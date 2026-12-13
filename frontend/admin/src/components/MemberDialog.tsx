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
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import { addMember, updateMember } from '../api/team.ts'
import { parseApiError } from '../api/errors.ts'
import type { Role, TeamMember, TemporaryPassword } from '../types.ts'
import { ROLES } from '../utils/labels.ts'

interface Props {
  /** Leave out to add someone new */
  member?: TeamMember
  /** The signed-in admin can't change their own role or switch themselves off */
  isSelf?: boolean
  onClose: () => void
  onAdded?: (result: TemporaryPassword) => void
  onSaved?: (member: TeamMember) => void
}

export default function MemberDialog({ member, isSelf = false, onClose, onAdded, onSaved }: Props) {
  const [values, setValues] = useState({
    name: member?.name ?? '',
    email: member?.email ?? '',
    role: member?.role ?? ('AGENT' as Role),
    active: member?.active ?? true,
  })
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const set = (field: 'name' | 'email' | 'role') => (event: ChangeEvent<HTMLInputElement>) => {
    setValues((current) => ({ ...current, [field]: event.target.value }))
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setFormError(null)
    try {
      if (member) {
        onSaved?.(await updateMember(member.id, { name: values.name, role: values.role, active: values.active }))
      } else {
        onAdded?.(await addMember({ name: values.name, email: values.email, role: values.role }))
      }
    } catch (error) {
      const problem = parseApiError(error)
      setFieldErrors(problem.fieldErrors)
      setFormError(problem.detail)
      setSaving(false)
    }
  }

  return (
    <Dialog open onClose={() => !saving && onClose()} aria-labelledby="member-dialog-title" maxWidth="xs" fullWidth>
      <Box component="form" onSubmit={save} noValidate>
        <DialogTitle id="member-dialog-title">{member ? `Edit ${member.name}` : 'Add a person'}</DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
          {!member && (
            <DialogContentText variant="body2">
              You'll get a temporary password to give them. They choose their own the first time they log in.
            </DialogContentText>
          )}
          {formError && <Alert severity="error">{formError}</Alert>}
          <TextField
            name="name"
            label="Name"
            value={values.name}
            onChange={set('name')}
            error={Boolean(fieldErrors.name)}
            helperText={fieldErrors.name}
            required
            autoFocus
            size="small"
            slotProps={{ htmlInput: { maxLength: 100 } }}
          />
          <TextField
            name="email"
            label="Work email"
            type="email"
            value={values.email}
            onChange={set('email')}
            error={Boolean(fieldErrors.email)}
            helperText={fieldErrors.email ?? (member ? 'Their login. To change it, add them again with the new email.' : undefined)}
            required
            disabled={Boolean(member)}
            size="small"
            slotProps={{ htmlInput: { maxLength: 255 } }}
          />
          <TextField
            name="role"
            label="Role"
            select
            value={values.role}
            onChange={set('role')}
            error={Boolean(fieldErrors.role)}
            helperText={fieldErrors.role ?? (isSelf ? "You can't change your own role." : ROLES[values.role].description)}
            disabled={isSelf}
            size="small"
          >
            {Object.entries(ROLES).map(([value, { label }]) => (
              <MenuItem key={value} value={value}>
                {label}
              </MenuItem>
            ))}
          </TextField>
          {member && (
            <Box>
              <FormControlLabel
                control={
                  <Switch
                    checked={values.active}
                    onChange={(event) => setValues((current) => ({ ...current, active: event.target.checked }))}
                    disabled={isSelf}
                  />
                }
                label="Can log in"
              />
              <DialogContentText variant="body2">
                {isSelf
                  ? "You can't switch off your own account."
                  : 'Switching this off signs them out at once. Their notes and replies keep their name.'}
              </DialogContentText>
            </Box>
          )}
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
            {member ? 'Save changes' : 'Add person'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  )
}
