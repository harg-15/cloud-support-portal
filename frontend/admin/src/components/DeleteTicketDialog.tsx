import type { ApiProblem, Ticket } from '../types.ts'
import { useState } from 'react'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import { parseApiError } from '../api/errors.ts'
import { deleteTicket } from '../api/tickets.ts'

// Asks before deleting, because the ticket disappears from the app right away
interface Props {
  ticket: Ticket
  open: boolean
  onClose: () => void
  onDeleted: () => void
  onError: (problem: ApiProblem) => void
}

export default function DeleteTicketDialog({ ticket, open, onClose, onDeleted, onError }: Props) {
  const [deleting, setDeleting] = useState(false)

  async function confirm() {
    setDeleting(true)
    try {
      await deleteTicket(ticket.id)
      onDeleted()
    } catch (error) {
      onError(parseApiError(error))
      onClose()
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={() => !deleting && onClose()}
      aria-labelledby="delete-ticket-title"
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle id="delete-ticket-title">
        Delete {ticket.ticketNo}?
      </DialogTitle>
      <DialogContent>
        <DialogContentText variant="body2">
          The ticket will be removed from the list, the dashboard counts and search. Its record is kept in
          the database, so it can be restored if needed.
        </DialogContentText>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={deleting}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="error"
          onClick={confirm}
          disabled={deleting}
          startIcon={deleting ? <CircularProgress size={16} color="inherit" /> : null}
        >
          Delete ticket
        </Button>
      </DialogActions>
    </Dialog>
  )
}
