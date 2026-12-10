import type { Ticket } from '../types.ts'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'

function recipients(ticket: Ticket) {
  const cc = ticket.ccEmails ? ticket.ccEmails.split(',').filter((e) => e.trim()).length : 0
  if (!cc) return ticket.email
  return `${ticket.email} and copied to ${cc} CC ${cc === 1 ? 'address' : 'addresses'}`
}

// A reply leaves the company as soon as it's saved, so it's confirmed first
interface Props {
  ticket: Ticket
  body: string
  open: boolean
  sending: boolean
  onCancel: () => void
  onConfirm: () => void
}

export default function SendReplyDialog({ ticket, body, open, sending, onCancel, onConfirm }: Props) {
  return (
    <Dialog
      open={open}
      onClose={() => !sending && onCancel()}
      aria-labelledby="send-reply-title"
      maxWidth="sm"
      fullWidth
    >
      <DialogTitle id="send-reply-title">
        Send this reply to the customer?
      </DialogTitle>
      <DialogContent>
        <DialogContentText variant="body2" sx={{ mb: 2 }}>
          It will be emailed to {recipients(ticket)}. An email can't be taken back once it's sent.
        </DialogContentText>
        <Box
          sx={{
            p: 1.5,
            maxHeight: 240,
            overflowY: 'auto',
            borderLeft: 3,
            borderColor: 'primary.main',
            bgcolor: 'grey.50',
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere',
            fontSize: '0.875rem',
          }}
        >
          {body.trim()}
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onCancel} disabled={sending}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={onConfirm}
          disabled={sending}
          startIcon={sending ? <CircularProgress size={16} color="inherit" /> : null}
        >
          Send reply
        </Button>
      </DialogActions>
    </Dialog>
  )
}
