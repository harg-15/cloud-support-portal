import { useEffect, useRef, useState, type FormEvent } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Container from '@mui/material/Container'
import Link from '@mui/material/Link'
import Paper from '@mui/material/Paper'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { parseApiError } from '../api/errors.ts'
import { lookUpStatus } from '../api/tickets.ts'
import type { TicketStatus, TicketStatusView } from '../types.ts'
import { formatDateTime } from '../utils/format.ts'
import { isValidEmail } from '../utils/validation.ts'

const TICKET_NO = /^CW-\d{8}-\d{4,}$/

// The three steps a request goes through. Closed is shown as the last step, done.
const STEPS: { status: TicketStatus; label: string }[] = [
  { status: 'OPEN', label: 'Open' },
  { status: 'IN_PROGRESS', label: 'In progress' },
  { status: 'RESOLVED', label: 'Resolved' },
]

const MEANING: Record<TicketStatus, { label: string; text: string }> = {
  OPEN: { label: 'Open', text: "We've received your request. Someone from the support team will pick it up soon." },
  IN_PROGRESS: { label: 'In progress', text: 'Someone on the support team is working on it.' },
  RESOLVED: {
    label: 'Resolved',
    text: "We believe it's fixed. If it isn't, reply to our last email and we'll pick it up again.",
  },
  CLOSED: { label: 'Closed', text: 'This request is closed. For anything new, send a new request.' },
}

function stepIndex(status: TicketStatus) {
  return status === 'CLOSED' ? STEPS.length - 1 : STEPS.findIndex((step) => step.status === status)
}

function Progress({ status }: { status: TicketStatus }) {
  const reached = stepIndex(status)
  return (
    <Box component="ol" aria-label="Progress" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
      {STEPS.map((step, index) => {
        const done = index <= reached
        const current = index === reached
        return (
          <Box component="li" key={step.status} aria-current={current ? 'step' : undefined}>
            <Box sx={{ height: 6, borderRadius: 3, bgcolor: done ? 'primary.main' : 'divider' }} />
            <Typography
              variant="body2"
              sx={{ mt: 1, fontWeight: current ? 700 : 500, color: done ? 'text.primary' : 'text.secondary' }}
            >
              {step.label}
            </Typography>
          </Box>
        )
      })}
    </Box>
  )
}

function Result({ ticket }: { ticket: TicketStatusView }) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => headingRef.current?.focus(), [ticket])
  const meaning = MEANING[ticket.status]

  return (
    <Paper variant="outlined" component="section" aria-labelledby="result-heading" sx={{ mt: 4, p: { xs: 2.5, sm: 4 }, borderRadius: 3 }}>
      <Typography variant="body2" color="text.secondary">
        {ticket.ticketNo}
      </Typography>
      <Typography id="result-heading" ref={headingRef} tabIndex={-1} variant="h2" sx={{ mt: 0.5, outline: 'none', overflowWrap: 'anywhere' }}>
        {ticket.subject}
      </Typography>

      <Box sx={{ mt: 3 }}>
        <Typography sx={{ fontWeight: 700, fontSize: '1.25rem' }}>{meaning.label}</Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
          {meaning.text}
        </Typography>
        <Progress status={ticket.status} />
      </Box>

      <Box component="dl" sx={{ mt: 3, mb: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 3, rowGap: 1 }}>
        <Typography component="dt" variant="body2" color="text.secondary">
          Sent
        </Typography>
        <Typography component="dd" variant="body2" sx={{ m: 0 }}>
          {formatDateTime(ticket.createdAt)}
        </Typography>
        <Typography component="dt" variant="body2" color="text.secondary">
          Last updated
        </Typography>
        <Typography component="dd" variant="body2" sx={{ m: 0 }}>
          {formatDateTime(ticket.lastUpdatedAt)}
        </Typography>
      </Box>

      <Typography variant="h3" sx={{ mt: 4, mb: 1.5, fontSize: '1.125rem', fontWeight: 700 }}>
        Replies from support
      </Typography>
      {ticket.replies.length === 0 ? (
        <Typography color="text.secondary">No replies yet. When the team writes to you, it shows here and comes by email.</Typography>
      ) : (
        <Box component="ol" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 2 }}>
          {ticket.replies.map((reply, index) => (
            <Box component="li" key={index} sx={{ borderLeft: 3, borderColor: 'primary.main', pl: 2 }}>
              <Typography variant="body2" color="text.secondary" component="time" dateTime={reply.sentAt}>
                CompWeb Support, {formatDateTime(reply.sentAt)}
              </Typography>
              <Typography sx={{ mt: 0.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: 1.6 }}>{reply.body}</Typography>
            </Box>
          ))}
        </Box>
      )}
    </Paper>
  )
}

export default function CheckStatusPage() {
  const [ticketNo, setTicketNo] = useState(() => new URLSearchParams(window.location.search).get('ticket') ?? '')
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState<{ ticketNo?: string; email?: string }>({})
  const [problem, setProblem] = useState<{ title: string; detail: string } | null>(null)
  const [ticket, setTicket] = useState<TicketStatusView | null>(null)
  const [loading, setLoading] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const number = ticketNo.trim().toUpperCase()
    const found: typeof errors = {}
    if (!number) found.ticketNo = 'Enter your ticket number.'
    else if (!TICKET_NO.test(number)) found.ticketNo = 'Ticket numbers look like CW-20261213-0001.'
    if (!email.trim()) found.email = 'Enter the email address you used for the request.'
    else if (!isValidEmail(email.trim())) found.email = 'Enter a valid email address.'
    setErrors(found)
    if (Object.keys(found).length) return

    setLoading(true)
    setProblem(null)
    setTicket(null)
    try {
      setTicket(await lookUpStatus(number, email.trim()))
    } catch (error) {
      const parsed = parseApiError(error)
      setProblem({
        title: parsed.status === 404 ? 'No request found' : parsed.status === 429 ? 'Please wait a little' : "Couldn't check right now",
        detail: parsed.detail,
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Container maxWidth={false} sx={{ maxWidth: 720, py: { xs: 4, md: 7 } }}>
      <Typography variant="h1">Check a request</Typography>
      <Typography color="text.secondary" sx={{ mt: 1, maxWidth: '60ch' }}>
        Enter the ticket number from your confirmation email and the email address you sent the request from.
      </Typography>

      <Box component="form" onSubmit={submit} noValidate sx={{ mt: 3, display: 'grid', gap: 2, gridTemplateColumns: { sm: '1fr 1fr' }, alignItems: 'start' }}>
        <TextField
          name="ticketNo"
          label="Ticket number"
          placeholder="CW-20261213-0001"
          value={ticketNo}
          onChange={(event) => {
            setTicketNo(event.target.value)
            setErrors((current) => ({ ...current, ticketNo: undefined }))
          }}
          error={Boolean(errors.ticketNo)}
          helperText={errors.ticketNo}
          required
          autoComplete="off"
          slotProps={{ htmlInput: { maxLength: 20, spellCheck: false } }}
        />
        <TextField
          name="email"
          label="Email address"
          type="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value)
            setErrors((current) => ({ ...current, email: undefined }))
          }}
          error={Boolean(errors.email)}
          helperText={errors.email}
          required
          autoComplete="email"
          slotProps={{ htmlInput: { maxLength: 255 } }}
        />
        <Box sx={{ gridColumn: '1 / -1' }}>
          <Button
            type="submit"
            variant="contained"
            size="large"
            disabled={loading}
            startIcon={loading ? <CircularProgress size={18} color="inherit" /> : null}
          >
            Check status
          </Button>
        </Box>
      </Box>

      {problem && (
        <Alert severity={problem.title === 'No request found' ? 'warning' : 'error'} sx={{ mt: 3 }} role="alert">
          <Typography sx={{ fontWeight: 600 }}>{problem.title}</Typography>
          {problem.detail}
        </Alert>
      )}

      {ticket && <Result ticket={ticket} />}

      <Typography variant="body2" color="text.secondary" sx={{ mt: 4 }}>
        Something new to report? <Link href="/">Send a new request</Link>.
      </Typography>
    </Container>
  )
}
