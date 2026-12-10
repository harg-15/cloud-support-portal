import type { ApiProblem, Ticket, TicketStatus } from '../types.ts'
import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import LockOutlinedIcon from '@mui/icons-material/LockOutlined'
import { parseApiError } from '../api/errors.ts'
import { updateTicketStatus } from '../api/tickets.ts'
import { statusLabel } from '../utils/labels.ts'

const NOTES: Partial<Record<TicketStatus, string | null>> = {
  CLOSED: "A closed ticket can't be reopened or changed again.",
  RESOLVED: 'The ticket can still be reopened later if the customer needs more help.',
  IN_PROGRESS: null,
}

interface Props {
  ticket: Ticket
  onChanged: (ticket: Ticket) => void
  onError: (problem: ApiProblem) => void
}

export default function StatusChanger({ ticket, onChanged, onError }: Props) {
  const options = ticket.allowedNextStatuses ?? []
  const [next, setNext] = useState<TicketStatus | ''>('')
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)

  if (options.length === 0) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}>
        <LockOutlinedIcon fontSize="small" aria-hidden />
        <Typography variant="body2">This ticket is closed</Typography>
      </Box>
    )
  }

  async function confirm() {
    setSaving(true)
    try {
      if (next) onChanged(await updateTicketStatus(ticket.id, next))
    } catch (error) {
      onError(parseApiError(error))
    } finally {
      setSaving(false)
      setConfirming(false)
      setNext('')
    }
  }

  return (
    <>
      <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
        <TextField
          select
          size="small"
          sx={{ flex: 1 }}
          label="Change status to"
          value={next}
          onChange={(event) => setNext(event.target.value as TicketStatus)}
        >
          {options.map((status) => (
            <MenuItem key={status} value={status}>
              {statusLabel(status)}
            </MenuItem>
          ))}
        </TextField>
        <Button
          variant="contained"
          disabled={!next}
          onClick={() => setConfirming(true)}
          sx={{ flexShrink: 0, height: 40 }}
        >
          Update
        </Button>
      </Box>

      <Dialog
        open={confirming}
        onClose={() => !saving && setConfirming(false)}
        aria-labelledby="status-dialog-title"
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle id="status-dialog-title">
          Change status from {statusLabel(ticket.status)} to {statusLabel(next)}?
        </DialogTitle>
        {next && NOTES[next] && (
          <DialogContent>
            <DialogContentText variant="body2">{NOTES[next]}</DialogContentText>
          </DialogContent>
        )}
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setConfirming(false)} disabled={saving}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={confirm}
            disabled={saving}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : null}
          >
            Change status
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
