import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import InputBase from '@mui/material/InputBase'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { keyframes } from '@mui/material/styles'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import CloseIcon from '@mui/icons-material/Close'
import CloudOutlinedIcon from '@mui/icons-material/CloudOutlined'
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined'
import LanguageIcon from '@mui/icons-material/Language'
import LockOutlinedIcon from '@mui/icons-material/LockOutlined'
import MailOutlinedIcon from '@mui/icons-material/MailOutlined'
import RestartAltIcon from '@mui/icons-material/RestartAlt'
import type { SvgIconComponent } from '@mui/icons-material'
import { ChatError, getChatEnabled, sendChat, type ChatAction, type ChatTurn } from '../api/chat.ts'
import { fonts } from '../theme.ts'
import DraftCard from './DraftCard.tsx'
import Reply from './Reply.tsx'
import StatusCheckCard from './StatusCheckCard.tsx'
import { sendDraftToForm } from './draft.ts'
import { tabStorage } from './storage.ts'

const MAX_TURNS = 20
const MAX_LENGTH = 1000
const SLOW_AFTER_MS = 10_000
const STORAGE_KEY = 'compweb.chat.messages'

const SUGGESTIONS: { text: string; Icon: SvgIconComponent }[] = [
  { text: "Emails aren't arriving", Icon: MailOutlinedIcon },
  { text: 'Our website is down', Icon: LanguageIcon },
  { text: "Can't connect to Tally on Cloud", Icon: CloudOutlinedIcon },
  { text: 'Check a request I sent', Icon: ConfirmationNumberOutlinedIcon },
]
const GREETING_KEY = 'compweb.chat.greeted'

const HIDDEN_LABELS: Record<string, string> = {
  email: 'email address',
  phone: 'phone number',
  card: 'card number',
  pan: 'PAN',
  secret: 'password or code',
}

interface Item {
  id: number
  role: 'USER' | 'ASSISTANT'
  text: string
  action?: ChatAction
  hidden?: string[]
  error?: { message: string; retry: boolean }
  streaming?: boolean
}

let nextId = Date.now()

function load(): Item[] {
  try {
    const stored = JSON.parse(tabStorage.get(STORAGE_KEY) ?? '[]') as Item[]
    return stored.filter((item) => !item.streaming && !item.error)
  } catch {
    return []
  }
}

function joinWords(words: string[]) {
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`
}

const bounce = keyframes`
  0%, 60%, 100% { transform: translateY(0); opacity: 0.45; }
  30% { transform: translateY(-4px); opacity: 1; }
`

/**
 * The support assistant: a "Get help" button that opens a chat panel. The conversation lives in
 * this tab only (sessionStorage), so it survives moving between the form and the status page
 * but is gone when the tab closes. The server keeps nothing.
 */
export default function ChatWidget() {
  const [enabled, setEnabled] = useState(false)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Item[]>(load)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [slow, setSlow] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const [greeting, setGreeting] = useState(false)
  const lift = useBottomBarLift()

  const launcherRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    getChatEnabled().then(setEnabled)
  }, [])

  // Once a visit, a short hello next to the button so people know there's an assistant to ask.
  // It goes away by itself after a few seconds or once the page scrolls, so it never sits over
  // the form.
  useEffect(() => {
    if (!enabled || tabStorage.get(GREETING_KEY) || items.length > 0) return
    const show = window.setTimeout(() => setGreeting(true), 2500)
    const hide = window.setTimeout(() => setGreeting(false), 10_500)
    const onScroll = () => setGreeting(false)
    window.addEventListener('scroll', onScroll, { passive: true, once: true })
    return () => {
      window.clearTimeout(show)
      window.clearTimeout(hide)
      window.removeEventListener('scroll', onScroll)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled])

  function dismissGreeting() {
    setGreeting(false)
    tabStorage.set(GREETING_KEY, '1')
  }

  useEffect(() => {
    tabStorage.set(STORAGE_KEY, JSON.stringify(items.filter((item) => !item.streaming)))
    const scroller = scrollRef.current
    if (scroller) scroller.scrollTop = scroller.scrollHeight
  }, [items])

  useEffect(() => {
    if (!open) return
    requestAnimationFrame(() => inputRef.current?.focus())
  }, [open])

  useEffect(() => () => abortRef.current?.abort(), [])

  const close = useCallback(() => {
    setOpen(false)
    requestAnimationFrame(() => launcherRef.current?.focus())
  }, [])

  // Escape closes the panel from anywhere, even when focus has left it
  useEffect(() => {
    if (!open) return
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, close])

  const update = (id: number, change: (item: Item) => Item) =>
    setItems((current) => current.map((item) => (item.id === id ? change(item) : item)))

  async function send(text: string, history: Item[] = items) {
    const message = text.trim()
    if (!message || busy) return
    const userItem: Item = { id: nextId++, role: 'USER', text: message }
    const replyItem: Item = { id: nextId++, role: 'ASSISTANT', text: '', streaming: true }
    const conversation = [...history.filter((item) => !item.error), userItem]
    setItems([...conversation, replyItem])
    setDraft('')
    inputRef.current?.focus()
    setBusy(true)
    setSlow(false)
    setAnnouncement('')

    const turns: ChatTurn[] = conversation
      .filter((item) => item.text)
      .map((item) => ({ role: item.role, text: item.text }))
    const controller = new AbortController()
    abortRef.current = controller
    const slowTimer = window.setTimeout(() => setSlow(true), SLOW_AFTER_MS)
    let reply = ''
    try {
      await sendChat(turns, {
        onNotice: (hidden) => update(userItem.id, (item) => ({ ...item, hidden })),
        onText: (piece) => {
          reply += piece
          setSlow(false)
          window.clearTimeout(slowTimer)
          update(replyItem.id, (item) => ({ ...item, text: item.text + piece }))
        },
        onAction: (action) => update(replyItem.id, (item) => ({ ...item, action })),
      }, controller.signal)
      update(replyItem.id, (item) => ({ ...item, streaming: false }))
      setAnnouncement(reply ? `Assistant: ${reply}` : 'The assistant replied.')
    } catch (error) {
      if (controller.signal.aborted) return
      const problem = error instanceof ChatError ? error : new ChatError("Something went wrong. Please try again.", true)
      update(replyItem.id, (item) => ({
        ...item,
        streaming: false,
        error: { message: problem.message, retry: problem.retry },
      }))
      setAnnouncement(problem.message)
    } finally {
      window.clearTimeout(slowTimer)
      setSlow(false)
      setBusy(false)
      if (abortRef.current === controller) abortRef.current = null
    }
  }

  function retry(failed: Item) {
    const index = items.findIndex((item) => item.id === failed.id)
    const question = items[index - 1]
    if (question?.role !== 'USER') return
    send(question.text, items.slice(0, index - 1))
  }

  function startOver() {
    abortRef.current?.abort()
    setItems([])
    setDraft('')
    setBusy(false)
    inputRef.current?.focus()
  }

  function continueToForm(action: Extract<ChatAction, { type: 'request_draft' }>) {
    sendDraftToForm({
      subject: action.subject,
      description: action.description,
      complaintType: action.complaintType,
      priority: action.priority,
    })
    // On a phone the panel covers the form, so it gets out of the way
    if (window.matchMedia('(max-width: 599.95px)').matches) setOpen(false)
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      send(draft)
    }
  }

  if (!enabled) return null

  const turnsUsed = items.filter((item) => item.role === 'USER').length
  const full = turnsUsed >= MAX_TURNS
  const empty = items.length === 0

  return (
    <>
      {greeting && !open && (
        <Box
          role="note"
          sx={{
            // Phones have no room for it next to the form
            display: { xs: 'none', sm: 'block' },
            position: 'fixed',
            right: { xs: 16, sm: 24 },
            bottom: { xs: 88 + lift, sm: 96 + lift },
            zIndex: 1300,
            width: 'min(300px, calc(100vw - 32px))',
            p: 1.75,
            pr: 4.5,
            borderRadius: '18px 18px 4px 18px',
            bgcolor: 'background.paper',
            color: 'text.primary',
            border: '1px solid',
            borderColor: 'divider',
            boxShadow: '0 18px 40px -18px rgba(29, 26, 36, 0.45)',
            '@media (prefers-reduced-motion: no-preference)': { animation: `${rise} 240ms ease-out` },
          }}
        >
          <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.25 }}>Hi, I'm CompWeb's AI assistant</Typography>
          <Typography variant="body2" color="text.secondary">
            Ask me about email, websites, Tally on Cloud or a request you've sent.
          </Typography>
          <IconButton
            size="small"
            aria-label="Dismiss"
            onClick={dismissGreeting}
            sx={{ position: 'absolute', top: 6, right: 6, minHeight: 0 }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
      )}

      <Button
        ref={launcherRef}
        onClick={() => {
          if (open) {
            close()
          } else {
            dismissGreeting()
            setOpen(true)
          }
        }}
        aria-expanded={open}
        aria-controls="support-assistant"
        aria-label={open ? 'Close the AI assistant' : 'Ask the AI assistant'}
        sx={{
          position: 'fixed',
          right: { xs: 16, sm: 24 },
          bottom: { xs: 16 + lift, sm: 24 + lift },
          zIndex: 1300,
          display: open ? { xs: 'none', sm: 'inline-flex' } : 'inline-flex',
          width: 60,
          height: 60,
          minWidth: 0,
          minHeight: 0,
          p: 0,
          borderRadius: '50%',
          background: 'linear-gradient(135deg, #5b2a8c 0%, #36155a 100%)',
          color: '#ffffff',
          fontSize: '0.9375rem',
          boxShadow: '0 14px 34px -10px rgba(54, 21, 90, 0.7)',
          transition: 'transform 150ms ease, box-shadow 150ms ease, bottom 150ms ease',
          '&:hover': { transform: 'translateY(-1px)', boxShadow: '0 18px 38px -10px rgba(54, 21, 90, 0.8)' },
        }}
      >
        {open ? <CloseIcon sx={{ fontSize: 28 }} /> : <AutoAwesomeIcon sx={{ fontSize: 28 }} />}
        {!open && (
          <Box
            component="span"
            aria-hidden
            sx={{
              position: 'absolute',
              top: -4,
              right: -4,
              px: 0.6,
              borderRadius: 999,
              fontSize: '0.6875rem',
              fontWeight: 800,
              lineHeight: '18px',
              bgcolor: '#ffffff',
              color: '#5b2a8c',
              boxShadow: '0 2px 6px rgba(29, 26, 36, 0.25)',
            }}
          >
            AI
          </Box>
        )}
      </Button>

      {open && (
        <Box
          id="support-assistant"
          role="dialog"
          aria-modal="false"
          aria-labelledby="support-assistant-title"
          hidden={!open}
          sx={{
            position: 'fixed',
            zIndex: 1301,
            display: open ? 'flex' : 'none',
            flexDirection: 'column',
            bgcolor: 'background.default',
            overflow: 'hidden',
            inset: { xs: 0, sm: 'auto' },
            right: { sm: 24 },
            bottom: { sm: 100 },
            width: { sm: 410 },
            // Stops below the site's 64px top bar however short the window is
            height: { xs: '100dvh', sm: 'min(660px, calc(100dvh - 180px))' },
            borderRadius: { sm: '24px' },
            border: { sm: '1px solid' },
            borderColor: { sm: 'divider' },
            boxShadow: { sm: '0 30px 70px -24px rgba(29, 26, 36, 0.55)' },
            '@media (prefers-reduced-motion: no-preference)': {
              animation: open ? `${rise} 200ms ease-out` : 'none',
            },
          }}
        >
          <Box
            // Not a <header>: the page already has its banner landmark
            sx={{
              background: 'linear-gradient(135deg, #5b2a8c 0%, #36155a 100%)',
              color: '#ffffff',
              px: 2,
              pt: 1.75,
              pb: empty ? 2.5 : 1.75,
              transition: 'padding 200ms ease',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
              <AssistantMark size={40} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                  <Typography
                    id="support-assistant-title"
                    component="h2"
                    sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: '1.0625rem', lineHeight: 1.25 }}
                  >
                    CompWeb Assistant
                  </Typography>
                  <Box
                    component="span"
                    sx={{
                      px: 0.75,
                      borderRadius: 1,
                      fontSize: '0.6875rem',
                      fontWeight: 700,
                      lineHeight: '18px',
                      bgcolor: 'rgba(255, 255, 255, 0.18)',
                    }}
                  >
                    AI
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: '#d9cbe8', fontSize: '0.8125rem' }}>
                  <Box component="span" aria-hidden sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: '#6fd3a0' }} />
                  Online now
                </Box>
              </Box>
              {!empty && (
                <Tooltip title="Start a new chat">
                  <IconButton onClick={startOver} aria-label="Start a new chat" sx={{ color: '#ffffff' }}>
                    <RestartAltIcon />
                  </IconButton>
                </Tooltip>
              )}
              <IconButton onClick={close} aria-label="Close the assistant" sx={{ color: '#ffffff', mr: -1 }}>
                <CloseIcon />
              </IconButton>
            </Box>
            {empty && (
              <Box sx={{ mt: 2.5 }}>
                <Typography sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: '1.625rem', lineHeight: 1.2 }}>
                  How can I help?
                </Typography>
                <Typography sx={{ color: '#e6d6f8', fontSize: '0.9375rem', mt: 0.5 }}>
                  Describe the problem and I'll walk you through a fix, or get a request ready for our team.
                </Typography>
              </Box>
            )}
          </Box>

          <Box
            ref={scrollRef}
            sx={{ flex: 1, overflowY: 'auto', px: 2, pt: empty ? 0 : 2, pb: 2, overscrollBehavior: 'contain' }}
          >
            {empty ? (
              <Welcome onPick={(text) => send(text)} />
            ) : (
              <Box component="ol" aria-label="Conversation" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.75 }}>
                {items.map((item) => (
                  <Box component="li" key={item.id}>
                    {item.role === 'USER' ? (
                      <UserBubble item={item} />
                    ) : (
                      <AssistantBubble
                        item={item}
                        slow={slow && item.streaming === true}
                        onRetry={() => retry(item)}
                        onContinue={continueToForm}
                      />
                    )}
                  </Box>
                ))}
              </Box>
            )}
          </Box>

          <Box sx={{ px: 1.5, pt: 1.25, pb: 1.25, borderTop: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
            {full ? (
              <Box sx={{ textAlign: 'center', py: 1 }}>
                <Typography variant="body2" sx={{ mb: 1 }}>This chat has reached its length limit.</Typography>
                <Button variant="outlined" size="small" onClick={startOver} startIcon={<RestartAltIcon />}>
                  Start a new chat
                </Button>
              </Box>
            ) : (
              <Box
                component="form"
                onSubmit={(event) => {
                  event.preventDefault()
                  send(draft)
                }}
                sx={{
                  display: 'flex',
                  alignItems: 'flex-end',
                  gap: 1,
                  pl: 2,
                  pr: 0.75,
                  py: 0.75,
                  borderRadius: '22px',
                  border: '1px solid',
                  borderColor: 'field.border',
                  bgcolor: 'field.background',
                  transition: 'border-color 150ms ease',
                  '&:focus-within': { borderColor: 'primary.main', outline: '1px solid', outlineColor: 'primary.main' },
                }}
              >
                <InputBase
                  inputRef={inputRef}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value.slice(0, MAX_LENGTH))}
                  onKeyDown={onKeyDown}
                  multiline
                  maxRows={5}
                  placeholder="Describe the problem…"
                  inputProps={{ 'aria-label': 'Your question for the assistant', maxLength: MAX_LENGTH }}
                  sx={{ flex: 1, py: 0.75, fontSize: '0.9375rem' }}
                />
                <IconButton
                  type="submit"
                  aria-label="Send"
                  disabled={busy || !draft.trim()}
                  sx={{
                    background: 'linear-gradient(135deg, #5b2a8c 0%, #36155a 100%)',
                    color: '#ffffff',
                    width: 38,
                    height: 38,
                    minHeight: 0,
                    '&.Mui-disabled': { background: 'none', bgcolor: 'action.disabledBackground', color: 'action.disabled' },
                  }}
                >
                  <ArrowUpwardIcon fontSize="small" />
                </IconButton>
              </Box>
            )}
            {draft.length > MAX_LENGTH - 100 ? (
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75, textAlign: 'center' }}>
                {MAX_LENGTH - draft.length} characters left
              </Typography>
            ) : (
              <Box
                sx={{
                  mt: 0.875,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 0.625,
                  color: 'text.secondary',
                  fontSize: '0.71875rem',
                  letterSpacing: '0.01em',
                  flexWrap: 'wrap',
                  rowGap: 0.25,
                }}
              >
                <LockOutlinedIcon aria-hidden sx={{ fontSize: 13, opacity: 0.8 }} />
                <span>Never saved</span>
                <Box component="span" aria-hidden sx={{ width: 3, height: 3, borderRadius: '50%', bgcolor: 'currentColor', opacity: 0.5 }} />
                <span>Don't share passwords</span>
                <Box component="span" aria-hidden sx={{ width: 3, height: 3, borderRadius: '50%', bgcolor: 'currentColor', opacity: 0.5 }} />
                <span>AI can be wrong</span>
              </Box>
            )}
          </Box>

          <Box role="status" aria-live="polite" sx={visuallyHidden}>{announcement}</Box>
        </Box>
      )}
    </>
  )
}

/**
 * How far to raise the button so it doesn't cover a sticky bar at the bottom of the page (the
 * request form's Submit bar on a phone). Zero when no such bar is under the button.
 */
function useBottomBarLift() {
  const [lift, setLift] = useState(0)
  useEffect(() => {
    let frame = 0
    const measure = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const bar = document.querySelector<HTMLElement>('[data-bottom-bar]')
        const rect = bar?.getBoundingClientRect()
        const underButton = rect
          && rect.bottom >= window.innerHeight - 2
          && rect.top < window.innerHeight
          && rect.right > window.innerWidth - 110
        setLift(underButton ? Math.ceil(window.innerHeight - rect.top) : 0)
      })
    }
    measure()
    window.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    const observer = new MutationObserver(measure)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
      observer.disconnect()
    }
  }, [])
  return lift
}

/** The assistant's face: a sparkle on a soft white disc, used on the button, header and replies. */
function AssistantMark({ size }: { size: number }) {
  return (
    <Box
      aria-hidden
      sx={{
        flex: 'none',
        width: size,
        height: size,
        borderRadius: '50%',
        display: 'grid',
        placeItems: 'center',
        bgcolor: '#ffffff',
        color: '#5b2a8c',
        boxShadow: 'inset 0 0 0 1px rgba(91, 42, 140, 0.15)',
      }}
    >
      <AutoAwesomeIcon sx={{ fontSize: size * 0.52 }} />
    </Box>
  )
}

function Welcome({ onPick }: { onPick: (text: string) => void }) {
  return (
    <Box sx={{ pt: 2 }}>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', px: 0.5, mb: 1 }}>
        Common questions
      </Typography>
      <Box
        sx={{
          borderRadius: 3,
          bgcolor: 'background.paper',
          border: '1px solid',
          borderColor: 'divider',
          overflow: 'hidden',
        }}
      >
        {SUGGESTIONS.map(({ text, Icon }, index) => (
          <Box
            key={text}
            component="button"
            type="button"
            onClick={() => onPick(text)}
            sx={{
              all: 'unset',
              boxSizing: 'border-box',
              width: '100%',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              px: 1.75,
              py: 1.5,
              borderTop: index > 0 ? '1px solid' : 'none',
              borderColor: 'divider',
              transition: 'background-color 150ms ease',
              '&:hover': { bgcolor: 'action.hover' },
              '&:hover .chevron': { transform: 'translateX(2px)', color: 'primary.main' },
              '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
            }}
          >
            <Box
              sx={{
                flex: 'none',
                width: 34,
                height: 34,
                borderRadius: 2,
                display: 'grid',
                placeItems: 'center',
                bgcolor: 'action.selected',
                color: 'primary.main',
              }}
            >
              <Icon fontSize="small" />
            </Box>
            <Typography variant="body2" sx={{ flex: 1, fontWeight: 600 }}>{text}</Typography>
            <ChevronRightIcon className="chevron" fontSize="small" sx={{ color: 'text.secondary', transition: 'transform 150ms ease' }} />
          </Box>
        ))}
      </Box>
    </Box>
  )
}

function UserBubble({ item }: { item: Item }) {
  const hidden = (item.hidden ?? []).map((kind) => HIDDEN_LABELS[kind] ?? kind)
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
      <Box
        sx={{
          maxWidth: '85%',
          px: 1.75,
          py: 1.1,
          borderRadius: '20px 20px 6px 20px',
          background: 'linear-gradient(135deg, #5b2a8c 0%, #45206e 100%)',
          color: '#ffffff',
          whiteSpace: 'pre-wrap',
          overflowWrap: 'anywhere',
          fontSize: '0.9375rem',
          lineHeight: 1.5,
        }}
      >
        <Box component="span" sx={visuallyHidden}>You: </Box>
        {item.text}
      </Box>
      {hidden.length > 0 && (
        <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, maxWidth: '85%', textAlign: 'right' }}>
          Your {joinWords(hidden)} {hidden.length > 1 ? 'were' : 'was'} hidden before this was sent to the AI.
          {item.hidden?.includes('secret') && ' Please change that password or code now.'}
        </Typography>
      )}
    </Box>
  )
}

function AssistantBubble({ item, slow, onRetry, onContinue }: {
  item: Item
  slow: boolean
  onRetry: () => void
  onContinue: (action: Extract<ChatAction, { type: 'request_draft' }>) => void
}) {
  const waiting = item.streaming && !item.text
  const fallbackText = item.action?.type === 'status_check'
    ? 'Enter your ticket number and email below to see where your request is.'
    : item.action?.type === 'request_draft'
      ? "I've got a request ready for our team. Check it and continue."
      : ''
  const bubble = {
    px: 1.75,
    py: 1.25,
    borderRadius: '6px 20px 20px 20px',
    bgcolor: 'background.paper',
    border: '1px solid',
    borderColor: 'divider',
    fontSize: '0.9375rem',
    lineHeight: 1.55,
  }
  return (
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
      <AssistantMark size={28} />
      <Box sx={{ flex: 1, minWidth: 0, maxWidth: 'calc(100% - 36px)' }}>
        <Box component="span" sx={visuallyHidden}>Assistant: </Box>
        {waiting ? (
          <Box sx={{ ...bubble, display: 'inline-flex', alignItems: 'center', gap: 1.25 }}>
            <Box aria-hidden sx={{ display: 'flex', gap: 0.5 }}>
              {[0, 1, 2].map((dot) => (
                <Box
                  key={dot}
                  sx={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    bgcolor: 'primary.main',
                    opacity: 0.6,
                    '@media (prefers-reduced-motion: no-preference)': {
                      animation: `${bounce} 1.2s ${dot * 0.15}s infinite ease-in-out`,
                    },
                  }}
                />
              ))}
            </Box>
            <Typography variant="caption" color="text.secondary">
              {slow ? 'Still working on it…' : 'Thinking…'}
            </Typography>
          </Box>
        ) : item.error ? (
          <Box role="alert" sx={{ ...bubble, borderColor: 'error.main' }}>
            <Typography variant="body2">{item.error.message}</Typography>
            {item.error.retry && (
              <Button size="small" onClick={onRetry} startIcon={<RestartAltIcon />} sx={{ mt: 0.5, ml: -1 }}>
                Try again
              </Button>
            )}
          </Box>
        ) : (
          (item.text || fallbackText) && (
            <Box sx={bubble}>
              <Reply text={item.text || fallbackText} />
            </Box>
          )
        )}
        {!item.streaming && item.action?.type === 'status_check' && <StatusCheckCard />}
        {!item.streaming && item.action?.type === 'request_draft' && (
          <DraftCard draft={item.action} onContinue={() => onContinue(item.action as Extract<ChatAction, { type: 'request_draft' }>)} />
        )}
      </Box>
    </Box>
  )
}

const rise = keyframes`
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: none; }
`

const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const
