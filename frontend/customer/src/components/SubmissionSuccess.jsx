import { useEffect, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import TaskAltIcon from '@mui/icons-material/TaskAlt'
import CheckIcon from '@mui/icons-material/Check'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'

async function copyText(text) {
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
  document.execCommand('copy')
  textarea.remove()
}

export default function SubmissionSuccess({ ticketNo, email, attachmentCount, onReset }) {
  const [copied, setCopied] = useState(false)
  const headingRef = useRef(null)
  const timerRef = useRef(null)

  useEffect(() => {
    headingRef.current?.focus()
    return () => clearTimeout(timerRef.current)
  }, [])

  async function handleCopy() {
    try {
      await copyText(ticketNo)
      setCopied(true)
      clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <Paper variant="outlined" sx={{ px: { xs: 2.5, sm: 6 }, py: { xs: 4, sm: 6 }, textAlign: 'center' }}>
      <TaskAltIcon color="secondary" sx={{ fontSize: 56 }} aria-hidden />
      <Typography
        ref={headingRef}
        tabIndex={-1}
        variant="h1"
        sx={{ mt: 1.5, outline: 'none' }}
      >
        Your request has been received
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 1 }}>
        Our support team will review it shortly.
      </Typography>

      <Box
        sx={{
          mt: 4,
          mx: 'auto',
          maxWidth: 420,
          border: 1,
          borderColor: 'divider',
          borderRadius: 1,
          bgcolor: 'grey.50',
          px: 2.5,
          py: 2,
        }}
      >
        <Typography variant="overline" color="text.secondary" component="p" sx={{ lineHeight: 1.5 }}>
          Ticket number
        </Typography>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: 1.5,
            mt: 0.5,
          }}
        >
          <Typography
            component="p"
            data-testid="ticket-number"
            sx={{
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
              fontSize: { xs: '1.4rem', sm: '1.65rem' },
              fontWeight: 600,
              letterSpacing: '0.02em',
              color: 'primary.main',
            }}
          >
            {ticketNo}
          </Typography>
          <Button
            size="small"
            variant="outlined"
            onClick={handleCopy}
            startIcon={copied ? <CheckIcon /> : <ContentCopyIcon />}
            sx={{ bgcolor: 'background.paper', minWidth: 92 }}
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </Box>
      </Box>

      <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
        Please quote this number if you contact us about this request.
      </Typography>

      <Typography sx={{ mt: 3 }}>
        A confirmation email will be sent to <strong>{email}</strong>.
      </Typography>
      {attachmentCount > 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {attachmentCount === 1 ? '1 screenshot' : `${attachmentCount} screenshots`} attached.
        </Typography>
      )}

      <Button variant="contained" size="large" onClick={onReset} sx={{ mt: 4 }}>
        Submit another request
      </Button>
    </Paper>
  )
}
