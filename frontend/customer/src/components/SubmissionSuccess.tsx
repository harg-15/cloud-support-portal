import { useEffect, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import { keyframes } from '@mui/material/styles'
import CheckIcon from '@mui/icons-material/Check'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import { fonts } from '../theme.ts'

export interface SubmittedSummary {
  ticketNo: string
  email: string
  ccEmails: string[]
  subject: string
  requestType: string
  priority: string
  cloudUsername: string
  serverNameOrIp: string
  attachmentCount: number
}

interface Props {
  summary: SubmittedSummary
  onReset: () => void
}

async function copyText(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }
  // The Clipboard API is only available on HTTPS and localhost
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  const copied = document.execCommand('copy')
  textarea.remove()
  if (!copied) throw new Error('Copy failed')
}

const rise = keyframes`
  from { opacity: 0; transform: translateY(16px); }
  to { opacity: 1; transform: none; }
`

const draw = keyframes`
  to { stroke-dashoffset: 0; }
`

// A ticket with a notch cut out of each side where the tear line runs
const NOTCH = 12
const stubHalf = (side: 'top' | 'bottom') => {
  const edge = side === 'top' ? 'bottom' : 'top'
  return {
    WebkitMask: `radial-gradient(circle ${NOTCH}px at left ${edge}, transparent 98%, #000) ${edge} left / 51% 100% no-repeat, radial-gradient(circle ${NOTCH}px at right ${edge}, transparent 98%, #000) ${edge} right / 51% 100% no-repeat`,
    mask: `radial-gradient(circle ${NOTCH}px at left ${edge}, transparent 98%, #000) ${edge} left / 51% 100% no-repeat, radial-gradient(circle ${NOTCH}px at right ${edge}, transparent 98%, #000) ${edge} right / 51% 100% no-repeat`,
  }
}

const NEXT_STEPS = [
  {
    title: 'Check your inbox',
    text: 'A confirmation with your ticket number is on its way. Anyone you added in CC gets a copy.',
  },
  {
    title: 'The support team looks into it',
    text: 'Your request goes straight to the CompWeb support team, with your screenshots attached.',
  },
  {
    title: 'You hear back by email',
    text: 'Replies come to your email address, and you can check the status on this site any time.',
  },
]

export default function SubmissionSuccess({ summary, onReset }: Props) {
  const [copied, setCopied] = useState(false)
  const [copyFailed, setCopyFailed] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    headingRef.current?.focus()
    return () => clearTimeout(timerRef.current)
  }, [])

  async function handleCopy() {
    try {
      await copyText(summary.ticketNo)
      setCopied(true)
      setCopyFailed(false)
      clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
      setCopyFailed(true)
    }
  }

  const details: [string, string][] = [
    ['Subject', summary.subject],
    ['Request type', summary.requestType],
    ['Priority', summary.priority],
    ['Cloud username', summary.cloudUsername],
    ['Server', summary.serverNameOrIp],
    ['CC', summary.ccEmails.length ? summary.ccEmails.join(', ') : 'Nobody'],
    [
      'Screenshots',
      summary.attachmentCount === 0
        ? 'None'
        : summary.attachmentCount === 1
          ? '1 screenshot'
          : `${summary.attachmentCount} screenshots`,
    ],
  ]

  return (
    <Box sx={{ maxWidth: 720, mx: 'auto' }}>
      <Box
        sx={{
          filter: 'drop-shadow(0 0 1px var(--mui-palette-divider)) drop-shadow(0 18px 32px rgba(54, 21, 90, 0.18))',
          animation: `${rise} 420ms cubic-bezier(0.2, 0.8, 0.2, 1) both`,
        }}
      >
        <Box
          sx={{
            ...stubHalf('top'),
            bgcolor: 'band.main',
            color: 'band.text',
            borderRadius: '12px 12px 0 0',
            px: { xs: 3, sm: 6 },
            pt: { xs: 4, sm: 5 },
            pb: { xs: 3.5, sm: 4.5 },
            textAlign: 'center',
          }}
        >
          <Box
            component="svg"
            viewBox="0 0 52 52"
            aria-hidden
            sx={{ width: 56, height: 56, display: 'block', mx: 'auto' }}
          >
            <circle cx="26" cy="26" r="25" fill="#6fd3a0" />
            <Box
              component="path"
              d="M15 27l7 7 15-16"
              fill="none"
              stroke="#10291c"
              strokeWidth={4}
              strokeLinecap="round"
              strokeLinejoin="round"
              sx={{
                strokeDasharray: 40,
                strokeDashoffset: 40,
                animation: `${draw} 320ms 260ms ease-out forwards`,
              }}
            />
          </Box>
          <Typography
            ref={headingRef}
            tabIndex={-1}
            variant="h1"
            sx={{ mt: 2.5, outline: 'none', fontSize: 'clamp(1.75rem, 1.3rem + 2vw, 2.25rem)' }}
          >
            Your request has been received
          </Typography>
          <Typography sx={{ mt: 1.25, color: 'band.muted' }}>
            We've sent a confirmation to{' '}
            <Box component="strong" sx={{ color: 'band.text', wordBreak: 'break-word' }}>
              {summary.email}
            </Box>
            .
          </Typography>
        </Box>

        <Box
          sx={{
            ...stubHalf('bottom'),
            position: 'relative',
            bgcolor: 'background.paper',
            borderRadius: '0 0 12px 12px',
            px: { xs: 3, sm: 6 },
            py: { xs: 3.5, sm: 4 },
            textAlign: 'center',
            '&::before': {
              content: '""',
              position: 'absolute',
              top: 0,
              left: NOTCH + 8,
              right: NOTCH + 8,
              borderTop: '2px dashed',
              borderColor: 'divider',
            },
          }}
        >
          <Typography variant="body2" color="text.secondary" component="p" id="ticket-number-label">
            Ticket number
          </Typography>
          <Typography
            component="p"
            data-testid="ticket-number"
            aria-labelledby="ticket-number-label"
            sx={{
              mt: 0.5,
              fontFamily: fonts.display,
              fontSize: 'clamp(1.75rem, 1.3rem + 2vw, 2.5rem)',
              fontWeight: 700,
              letterSpacing: '-0.01em',
              fontVariantNumeric: 'tabular-nums',
              color: 'primary.main',
              wordBreak: 'break-all',
            }}
          >
            {summary.ticketNo}
          </Typography>
          <Button
            variant={copied ? 'contained' : 'outlined'}
            color={copied ? 'success' : 'primary'}
            onClick={handleCopy}
            startIcon={copied ? <CheckIcon /> : <ContentCopyIcon />}
            sx={{ mt: 2, minWidth: 148 }}
          >
            {copied ? 'Copied' : 'Copy number'}
          </Button>
          <Box role="status" sx={visuallyHidden}>
            {copied ? 'Ticket number copied' : ''}
          </Box>
          <Typography variant="body2" color={copyFailed ? 'error' : 'text.secondary'} sx={{ mt: 2 }}>
            {copyFailed
              ? "Your browser didn't allow copying. Select the number and copy it yourself."
              : 'Quote this number if you call or email us about this request.'}
          </Typography>
        </Box>
      </Box>

      <Paper variant="outlined" component="section" aria-labelledby="summary-title" sx={{ mt: 4, borderRadius: 3, p: { xs: 2.5, sm: 4 } }}>
        <Typography variant="h2" id="summary-title">
          What you sent
        </Typography>
        <Box component="dl" sx={{ m: 0, mt: 1.5 }}>
          {details.map(([term, value]) => (
            <Box
              key={term}
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '160px 1fr' },
                columnGap: 3,
                rowGap: 0.25,
                py: 1.25,
                '& + &': { borderTop: 1, borderColor: 'divider' },
              }}
            >
              <Box component="dt" sx={{ color: 'text.secondary', fontSize: '0.875rem', pt: { sm: 0.25 } }}>
                {term}
              </Box>
              <Box component="dd" sx={{ m: 0, wordBreak: 'break-word' }}>
                {value}
              </Box>
            </Box>
          ))}
        </Box>
      </Paper>

      <Paper variant="outlined" component="section" aria-labelledby="next-title" sx={{ mt: 3, borderRadius: 3, p: { xs: 2.5, sm: 4 } }}>
        <Typography variant="h2" id="next-title">
          What happens next
        </Typography>
        <Box component="ol" sx={{ listStyle: 'none', p: 0, m: 0, mt: 2.5, display: 'grid', gap: 2.5 }}>
          {NEXT_STEPS.map((step, index) => (
            <Box component="li" key={step.title} sx={{ display: 'flex', gap: 2 }}>
              <Box
                aria-hidden
                sx={{
                  width: 32,
                  height: 32,
                  flexShrink: 0,
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  bgcolor: 'action.selected',
                  color: 'primary.main',
                  fontFamily: fonts.display,
                  fontWeight: 700,
                }}
              >
                {index + 1}
              </Box>
              <Box>
                <Typography component="h3" variant="h3">
                  {step.title}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                  {step.text}
                </Typography>
              </Box>
            </Box>
          ))}
        </Box>
      </Paper>

      <Box sx={{ mt: 4, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 1.5 }}>
        <Button variant="contained" size="large" onClick={onReset}>
          Submit another request
        </Button>
        <Button variant="outlined" size="large" href={`/status?ticket=${encodeURIComponent(summary.ticketNo)}`}>
          Check its status
        </Button>
      </Box>
    </Box>
  )
}

const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const
