import { useState, type ChangeEvent, type FormEvent } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import MenuItem from '@mui/material/MenuItem'
import TextField, { type TextFieldProps } from '@mui/material/TextField'
import { parseApiError } from '../api/errors.ts'
import { updateTicket } from '../api/tickets.ts'
import type { Ticket, TicketEdit } from '../types.ts'
import { COMPLAINT_TYPES, PRIORITIES } from '../utils/labels.ts'

// Only these can be edited (design doc, section 5.2). The customer's details and the
// original message stay exactly as the customer sent them.
const FIELDS: (keyof TicketEdit)[] = ['priority', 'complaintType', 'subject', 'contactNo', 'serverNameOrIp']

function initialValues(ticket: Ticket): TicketEdit {
  return Object.fromEntries(FIELDS.map((field) => [field, ticket[field] ?? ''])) as unknown as TicketEdit
}

// Edits the editable fields at once. The server validates and trims the values
// and answers with the saved ticket, which the page then shows.
interface Props {
  ticket: Ticket
  open: boolean
  onClose: () => void
  onSaved: (ticket: Ticket) => void
}

export default function EditTicketDialog({ ticket, open, onClose, onSaved }: Props) {
  const [values, setValues] = useState(() => initialValues(ticket))
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const set = (field: keyof TicketEdit) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setValues((current) => ({ ...current, [field]: event.target.value }))
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setFormError(null)
    try {
      onSaved(await updateTicket(ticket.id, values))
    } catch (error) {
      const problem = parseApiError(error)
      setFieldErrors(problem.fieldErrors)
      setFormError(problem.detail)
    } finally {
      setSaving(false)
    }
  }

  const field = (name: keyof TicketEdit, label: string, props: Partial<TextFieldProps> = {}) => (
    <TextField
      name={name}
      label={label}
      value={values[name]}
      onChange={set(name)}
      error={Boolean(fieldErrors[name])}
      helperText={fieldErrors[name] ?? props.helperText}
      size="small"
      fullWidth
      {...props}
    />
  )

  return (
    <Dialog
      open={open}
      onClose={() => !saving && onClose()}
      aria-labelledby="edit-ticket-title"
      maxWidth="sm"
      fullWidth
    >
      <Box component="form" onSubmit={save} noValidate>
        <DialogTitle id="edit-ticket-title">
          Edit {ticket.ticketNo}
        </DialogTitle>
        <DialogContent dividers>
          <DialogContentText variant="body2" sx={{ mb: 2 }}>
            The customer's details and original message can't be changed: they are the record of what the
            customer sent.
          </DialogContentText>
          {formError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {formError}
            </Alert>
          )}
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
            {field('priority', 'Priority', {
              select: true,
              required: true,
              children: Object.entries(PRIORITIES).map(([value, { label }]) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              )),
            })}
            {field('complaintType', 'Type', {
              select: true,
              required: true,
              children: Object.entries(COMPLAINT_TYPES).map(([value, label]) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              )),
            })}
            <Box sx={{ gridColumn: '1 / -1' }}>{field('subject', 'Subject', { required: true })}</Box>
            {field('contactNo', 'Contact number', { required: true })}
            {field('serverNameOrIp', 'Server name / IP', { required: true })}
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={saving}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : null}
          >
            Save changes
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  )
}
