import { useState, type FormEvent } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Link from '@mui/material/Link'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { parseApiError } from '../api/errors.ts'
import { lookUpStatus } from '../api/tickets.ts'
import type { TicketStatusView } from '../types.ts'
import { formatDateTime } from '../utils/format.ts'
import { MEANING, TICKET_NO } from '../utils/status.ts'
import { isValidEmail } from '../utils/validation.ts'

/**
 * The status check inside the chat. It calls the same endpoint as the status page, from the
 * customer's browser: the assistant never sees the ticket number, the email or the answer.
 */
export default function StatusCheckCard() {
  const [ticketNo, setTicketNo] = useState('')
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState<{ ticketNo?: string; email?: string }>({})
  const [problem, setProblem] = useState('')
  const [loading, setLoading] = useState(false)
  const [found, setFound] = useState<TicketStatusView | null>(null)

  async function check(event: FormEvent) {
    event.preventDefault()
    const number = ticketNo.trim().toUpperCase()
    const next: typeof errors = {}
    if (!TICKET_NO.test(number)) next.ticketNo = 'Ticket numbers look like CW-20261213-0001.'
    if (!isValidEmail(email.trim())) next.email = 'Enter the email address you used on the request.'
    setErrors(next)
    setProblem('')
    if (next.ticketNo || next.email) return
    setLoading(true)
    try {
      setFound(await lookUpStatus(number, email.trim()))
    } catch (error) {
      setProblem(parseApiError(error).detail)
    } finally {
      setLoading(false)
    }
  }

  if (found) {
    const meaning = MEANING[found.status]
    const latest = found.replies.at(-1)
    return (
      <Box role="status" sx={card}>
        <Typography variant="caption" color="text.secondary">{found.ticketNo}</Typography>
        <Typography sx={{ fontWeight: 600, lineHeight: 1.35, mt: 0.25 }}>{found.subject}</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
          <Box component="span" sx={{ ...statusChip, ...chipColour[found.status] }}>{meaning.label}</Box>
          <Typography variant="caption" color="text.secondary">
            Updated {formatDateTime(found.lastUpdatedAt)}
          </Typography>
        </Box>
        <Typography variant="body2" sx={{ mt: 1 }}>{meaning.text}</Typography>
        {latest && (
          <Box sx={{ mt: 1.25, pl: 1.25, borderLeft: '3px solid', borderColor: 'divider' }}>
            <Typography variant="caption" color="text.secondary">Latest reply from the team</Typography>
            <Typography variant="body2" sx={{ whiteSpace: 'pre-line' }}>
              {latest.body.length > 280 ? `${latest.body.slice(0, 279)}…` : latest.body}
            </Typography>
          </Box>
        )}
        <Link href="/status" variant="body2" sx={{ display: 'inline-block', mt: 1.25, fontWeight: 600 }}>
          See every reply on the status page
        </Link>
      </Box>
    )
  }

  return (
    <Box component="form" noValidate onSubmit={check} aria-label="Check a request" sx={card}>
      <Typography sx={{ fontWeight: 600, mb: 1.25 }}>Check a request</Typography>
      <TextField
        label="Ticket number"
        size="small"
        value={ticketNo}
        onChange={(event) => setTicketNo(event.target.value)}
        placeholder="CW-20261213-0001"
        error={Boolean(errors.ticketNo)}
        helperText={errors.ticketNo}
        autoComplete="off"
        slotProps={{ htmlInput: { spellCheck: false, autoCapitalize: 'characters' } }}
        sx={{ mb: 1.25 }}
      />
      <TextField
        label="Email used on the request"
        size="small"
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={Boolean(errors.email)}
        helperText={errors.email}
        autoComplete="email"
        sx={{ mb: 1.25 }}
      />
      {problem && (
        <Typography variant="body2" color="error" role="alert" sx={{ mb: 1 }}>{problem}</Typography>
      )}
      <Button type="submit" variant="contained" size="small" disabled={loading} fullWidth
        startIcon={loading ? <CircularProgress size={16} color="inherit" /> : null}>
        {loading ? 'Checking…' : 'Check status'}
      </Button>
    </Box>
  )
}

const card = {
  mt: 1,
  p: 1.75,
  borderRadius: 2.5,
  border: '1px solid',
  borderColor: 'divider',
  bgcolor: 'background.paper',
}

const statusChip = {
  px: 1,
  py: 0.25,
  borderRadius: 999,
  fontSize: '0.75rem',
  fontWeight: 600,
}

const chipColour = {
  OPEN: { bgcolor: '#e8effd', color: '#1d4ed8' },
  IN_PROGRESS: { bgcolor: '#fdf3df', color: '#8a4b00' },
  RESOLVED: { bgcolor: '#e3f4ea', color: '#166534' },
  CLOSED: { bgcolor: '#ececf0', color: '#3f3d46' },
} as const
