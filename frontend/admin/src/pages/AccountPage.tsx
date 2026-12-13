import { useState, type ChangeEvent, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { parseApiError } from '../api/errors.ts'
import { changeMyPassword, updateMyName } from '../api/team.ts'
import { useAuth } from '../auth/AuthContext.ts'
import PageHeader from '../components/PageHeader.tsx'
import SectionCard from '../components/SectionCard.tsx'
import { ROLES } from '../utils/labels.ts'
import { safeRedirect } from '../utils/safeRedirect.ts'

const MIN_LENGTH = 10

function NameForm() {
  const { admin, renameAdmin } = useAuth()
  const [name, setName] = useState(admin?.name ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)

  async function save(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    setSaved(false)
    try {
      const updated = await updateMyName(name)
      renameAdmin(updated.name)
      setName(updated.name)
      setSaved(true)
    } catch (failure) {
      const problem = parseApiError(failure)
      setError(problem.fieldErrors.name ? `Name ${problem.fieldErrors.name}.` : problem.detail)
    } finally {
      setSaving(false)
    }
  }

  return (
    <SectionCard title="Your name">
      <Box component="form" onSubmit={save} noValidate sx={{ display: 'grid', gap: 2, maxWidth: 420 }}>
        <Typography variant="body2" color="text.secondary">
          Shown next to the notes and replies you write.
        </Typography>
        {error && <Alert severity="error">{error}</Alert>}
        {saved && <Alert severity="success">Name saved.</Alert>}
        <TextField
          name="name"
          label="Name"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            setSaved(false)
          }}
          required
          size="small"
          slotProps={{ htmlInput: { maxLength: 100 } }}
        />
        <Box>
          <Button
            type="submit"
            variant="outlined"
            disabled={saving || !name.trim() || name.trim() === admin?.name}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : null}
          >
            Save name
          </Button>
        </Box>
      </Box>
    </SectionCard>
  )
}

function PasswordForm({ temporary }: { temporary: boolean }) {
  const { replaceSession } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [values, setValues] = useState({ current: '', next: '', repeat: '' })
  const [errors, setErrors] = useState<{ current?: string; next?: string; repeat?: string }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [saving, setSaving] = useState(false)

  const set = (field: keyof typeof values) => (event: ChangeEvent<HTMLInputElement>) => {
    setValues((current) => ({ ...current, [field]: event.target.value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setDone(false)
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    const found: typeof errors = {}
    if (!values.current) found.current = temporary ? 'Enter the temporary password you were given.' : 'Enter your current password.'
    if (values.next.length < MIN_LENGTH) found.next = `Use at least ${MIN_LENGTH} characters.`
    if (values.repeat !== values.next) found.repeat = "This doesn't match the new password."
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSaving(true)
    setFormError(null)
    try {
      replaceSession(await changeMyPassword(values.current, values.next))
      setValues({ current: '', next: '', repeat: '' })
      if (temporary) {
        navigate(safeRedirect((location.state as { from?: unknown } | null)?.from), { replace: true })
        return
      }
      setDone(true)
    } catch (failure) {
      const problem = parseApiError(failure)
      if (problem.title === 'Wrong password') setErrors({ current: problem.detail })
      else if (problem.title === 'Weak password' || problem.title === 'Same password') setErrors({ next: problem.detail })
      else setFormError(problem.detail)
    } finally {
      setSaving(false)
    }
  }

  return (
    <SectionCard title={temporary ? 'Choose your password' : 'Password'}>
      <Box component="form" onSubmit={save} noValidate sx={{ display: 'grid', gap: 2, maxWidth: 420 }}>
        <Typography variant="body2" color="text.secondary">
          At least {MIN_LENGTH} characters. A few unrelated words are easy to remember and hard to guess.
          {!temporary && ' Changing it signs you out on every other device.'}
        </Typography>
        {formError && <Alert severity="error">{formError}</Alert>}
        {done && <Alert severity="success">Password changed. Other devices have been signed out.</Alert>}
        <TextField
          name="currentPassword"
          label={temporary ? 'Temporary password' : 'Current password'}
          type="password"
          autoComplete="current-password"
          value={values.current}
          onChange={set('current')}
          error={Boolean(errors.current)}
          helperText={errors.current}
          required
          size="small"
        />
        <TextField
          name="newPassword"
          label="New password"
          type="password"
          autoComplete="new-password"
          value={values.next}
          onChange={set('next')}
          error={Boolean(errors.next)}
          helperText={errors.next}
          required
          size="small"
          slotProps={{ htmlInput: { maxLength: 72 } }}
        />
        <TextField
          name="repeatPassword"
          label="New password again"
          type="password"
          autoComplete="new-password"
          value={values.repeat}
          onChange={set('repeat')}
          error={Boolean(errors.repeat)}
          helperText={errors.repeat}
          required
          size="small"
          slotProps={{ htmlInput: { maxLength: 72 } }}
        />
        <Box>
          <Button
            type="submit"
            variant="contained"
            disabled={saving}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : null}
          >
            {temporary ? 'Save password and continue' : 'Change password'}
          </Button>
        </Box>
      </Box>
    </SectionCard>
  )
}

export default function AccountPage() {
  const { admin } = useAuth()
  if (!admin) return null
  const temporary = admin.mustChangePassword

  return (
    <>
      <PageHeader
        title="Your account"
        subtitle={`${admin.email}, ${ROLES[admin.role].label.toLowerCase()}`}
      />
      {temporary && (
        <Alert severity="info" sx={{ mb: 3 }}>
          You logged in with a temporary password. Choose your own to start using Cloud Support Admin.
        </Alert>
      )}
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: temporary ? '1fr' : '1fr 1fr' }, alignItems: 'start' }}>
        <PasswordForm temporary={temporary} />
        {!temporary && <NameForm />}
      </Box>
    </>
  )
}
