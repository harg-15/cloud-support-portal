import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import Typography from '@mui/material/Typography'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import type { TemporaryPassword } from '../types.ts'

interface Props {
  result: TemporaryPassword
  onClose: () => void
}

/** The only time a temporary password is visible. Closing the dialog loses it for good. */
export default function TemporaryPasswordDialog({ result, onClose }: Props) {
  const [copied, setCopied] = useState<boolean | null>(null)
  const { member, temporaryPassword } = result

  async function copy() {
    try {
      await navigator.clipboard.writeText(temporaryPassword)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <Dialog open onClose={onClose} aria-labelledby="temporary-password-title" maxWidth="xs" fullWidth>
      <DialogTitle id="temporary-password-title">Temporary password for {member.name}</DialogTitle>
      <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
        <DialogContentText variant="body2">
          Give it to {member.name} in person or over the phone, not by email. They log in with {member.email} and
          this password, then choose their own.
        </DialogContentText>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1,
            p: 1.5,
            borderRadius: 2,
            bgcolor: 'action.hover',
          }}
        >
          <Typography
            component="code"
            aria-label="Temporary password"
            sx={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', fontSize: '1.125rem', letterSpacing: '0.06em', wordBreak: 'break-all' }}
          >
            {temporaryPassword}
          </Typography>
          <Button size="small" startIcon={<ContentCopyIcon fontSize="small" />} onClick={copy}>
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </Box>
        {copied === false && <Alert severity="warning">Couldn't copy. Select the password and copy it yourself.</Alert>}
        <Alert severity="info">You won't see this password again. If it's lost, reset it.</Alert>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button variant="contained" onClick={onClose}>
          Done
        </Button>
      </DialogActions>
    </Dialog>
  )
}
