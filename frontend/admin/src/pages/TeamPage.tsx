import { useCallback, useState } from 'react'
import Alert from '@mui/material/Alert'
import Avatar from '@mui/material/Avatar'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import Skeleton from '@mui/material/Skeleton'
import Snackbar from '@mui/material/Snackbar'
import Typography from '@mui/material/Typography'
import PersonAddAlt1OutlinedIcon from '@mui/icons-material/PersonAddAlt1Outlined'
import { parseApiError } from '../api/errors.ts'
import { listTeam, resetPassword } from '../api/team.ts'
import { useAuth } from '../auth/AuthContext.ts'
import MemberDialog from '../components/MemberDialog.tsx'
import PageHeader from '../components/PageHeader.tsx'
import SectionCard from '../components/SectionCard.tsx'
import TemporaryPasswordDialog from '../components/TemporaryPasswordDialog.tsx'
import ToneChip from '../components/ToneChip.tsx'
import useRequest from '../hooks/useRequest.ts'
import type { TeamMember, TemporaryPassword } from '../types.ts'
import { formatDateTime } from '../utils/format.ts'
import { initials } from '../utils/initials.ts'
import { INACTIVE_TONE, ROLES } from '../utils/labels.ts'

function lastSeen(member: TeamMember) {
  if (member.lastLoginAt) return `Last logged in ${formatDateTime(member.lastLoginAt)}`
  return member.mustChangePassword ? "Hasn't logged in yet" : 'Never logged in'
}

function ResetDialog({ member, onClose, onReset }: { member: TeamMember; onClose: () => void; onReset: (result: TemporaryPassword) => void }) {
  const [error, setError] = useState<string | null>(null)
  const [working, setWorking] = useState(false)

  async function reset() {
    setWorking(true)
    setError(null)
    try {
      onReset(await resetPassword(member.id))
    } catch (failure) {
      setError(parseApiError(failure).detail)
      setWorking(false)
    }
  }

  return (
    <Dialog open onClose={() => !working && onClose()} aria-labelledby="reset-title" maxWidth="xs" fullWidth>
      <DialogTitle id="reset-title">Reset {member.name}'s password?</DialogTitle>
      <DialogContent>
        <DialogContentText variant="body2">
          They're signed out everywhere at once. You'll get a temporary password to give them, and they choose a
          new one when they next log in.
        </DialogContentText>
        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={working}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="error"
          onClick={reset}
          disabled={working}
          startIcon={working ? <CircularProgress size={16} color="inherit" /> : null}
        >
          Reset password
        </Button>
      </DialogActions>
    </Dialog>
  )
}

type Open =
  | { kind: 'add' }
  | { kind: 'edit'; member: TeamMember }
  | { kind: 'reset'; member: TeamMember }
  | { kind: 'password'; result: TemporaryPassword }
  | null

export default function TeamPage() {
  const { admin } = useAuth()
  const load = useCallback(() => listTeam(), [])
  const { data: team, error, loading, retry } = useRequest(load)
  const [open, setOpen] = useState<Open>(null)
  const [toast, setToast] = useState<string | null>(null)

  const showPassword = (result: TemporaryPassword) => {
    setOpen({ kind: 'password', result })
    retry()
  }

  return (
    <>
      <PageHeader
        title="Team"
        subtitle="Everyone who can log in to Cloud Support Admin."
        actions={
          <Button variant="contained" startIcon={<PersonAddAlt1OutlinedIcon />} onClick={() => setOpen({ kind: 'add' })}>
            Add a person
          </Button>
        }
      />

      {error && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" onClick={retry}>
              Try again
            </Button>
          }
        >
          {error.detail}
        </Alert>
      )}

      <SectionCard title={team ? `People (${team.length})` : 'People'} padded={false}>
        {!team && loading && (
          <Box sx={{ p: 2.5, display: 'grid', gap: 2 }} aria-label="Loading team">
            {[0, 1, 2].map((row) => (
              <Skeleton key={row} variant="rounded" height={48} />
            ))}
          </Box>
        )}
        {team && (
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {team.map((member) => {
              const isSelf = member.id === admin?.id
              return (
                <Box
                  component="li"
                  key={member.id}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: 'auto 1fr', md: 'auto minmax(0, 1fr) 150px auto' },
                    alignItems: 'center',
                    columnGap: 2,
                    rowGap: 1.25,
                    px: { xs: 2, sm: 2.5 },
                    py: 2,
                    borderTop: 1,
                    borderColor: 'divider',
                    '&:first-of-type': { borderTop: 0 },
                  }}
                >
                  <Avatar
                    aria-hidden
                    // Grey for someone switched off. Dimming the whole row made its labels too faint to read
                    sx={{ width: 40, height: 40, fontSize: '0.875rem', fontWeight: 600, bgcolor: member.active ? 'primary.main' : 'grey.700', color: member.active ? 'primary.contrastText' : 'common.white' }}
                  >
                    {initials(member.name)}
                  </Avatar>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 600 }} noWrap>
                      {member.name}
                      {isSelf && (
                        <Typography component="span" color="text.secondary" sx={{ fontWeight: 400 }}>
                          {' '}
                          (you)
                        </Typography>
                      )}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" noWrap>
                      {member.email}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.8125rem' }}>
                      {lastSeen(member)}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, gridColumn: { xs: '2', md: 'auto' } }}>
                    <ToneChip label={ROLES[member.role].label} tone={ROLES[member.role].tone} />
                    {!member.active && <ToneChip label="Can't log in" tone={INACTIVE_TONE} />}
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1, gridColumn: { xs: '2', md: 'auto' }, justifySelf: { md: 'end' } }}>
                    <Button size="small" variant="outlined" onClick={() => setOpen({ kind: 'edit', member })} aria-label={`Edit ${member.name}`}>
                      Edit
                    </Button>
                    {!isSelf && member.active && (
                      <Button size="small" onClick={() => setOpen({ kind: 'reset', member })} aria-label={`Reset password for ${member.name}`}>
                        Reset password
                      </Button>
                    )}
                  </Box>
                </Box>
              )
            })}
          </Box>
        )}
      </SectionCard>

      {open?.kind === 'add' && <MemberDialog onClose={() => setOpen(null)} onAdded={showPassword} />}
      {open?.kind === 'edit' && (
        <MemberDialog
          member={open.member}
          isSelf={open.member.id === admin?.id}
          onClose={() => setOpen(null)}
          onSaved={(saved) => {
            setOpen(null)
            setToast(`Saved changes to ${saved.name}.`)
            retry()
          }}
        />
      )}
      {open?.kind === 'reset' && <ResetDialog member={open.member} onClose={() => setOpen(null)} onReset={showPassword} />}
      {open?.kind === 'password' && <TemporaryPasswordDialog result={open.result} onClose={() => setOpen(null)} />}

      <Snackbar open={Boolean(toast)} autoHideDuration={4000} onClose={() => setToast(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="success" variant="filled" onClose={() => setToast(null)} sx={{ width: '100%' }}>
          {toast}
        </Alert>
      </Snackbar>
    </>
  )
}
