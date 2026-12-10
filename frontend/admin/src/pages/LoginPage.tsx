import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined'
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined'
import { usingMocks } from '../api/client.ts'
import { parseApiError } from '../api/errors.ts'
import { useAuth } from '../auth/AuthContext.ts'
import serverRack from '../assets/server-rack.webp'
import Logo from '../components/Logo.tsx'
import ThemeToggle from '../components/ThemeToggle.tsx'
import { fonts } from '../theme.ts'
import { safeRedirect } from '../utils/safeRedirect.ts'

export default function LoginPage() {
  const { token, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({})
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const destination = safeRedirect((location.state as { from?: unknown } | null)?.from)
  if (token) return <Navigate to={destination} replace />

  const expired = searchParams.get('expired') === '1' && !error

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (submitting) return

    const missing: typeof fieldErrors = {}
    if (!email.trim()) missing.email = 'Enter your email address'
    if (!password) missing.password = 'Enter your password'
    setFieldErrors(missing)
    setError('')
    if (Object.keys(missing).length) return

    setSubmitting(true)
    try {
      await login(email.trim(), password)
      navigate(destination, { replace: true })
    } catch (err) {
      const problem = parseApiError(err)
      setError(problem.status === 401 ? 'Invalid email or password.' : problem.detail)
      setSubmitting(false)
    }
  }

  return (
    <Box
      component="main"
      sx={{
        minHeight: '100vh',
        bgcolor: 'background.default',
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 5fr) minmax(0, 6fr)' },
      }}
    >
      <Box
        sx={{
          position: 'relative',
          overflow: 'hidden',
          bgcolor: 'band.main',
          color: 'band.text',
          px: { xs: 3, sm: 5, md: 6 },
          py: { xs: 3, md: 6 },
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          // A CSS background inside a media query, so phones never download the photo
          backgroundImage: {
            md: `linear-gradient(180deg, rgba(42, 15, 68, 0.55) 0%, rgba(30, 10, 50, 0.92) 70%), url(${serverRack})`,
          },
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <Logo variant="white" height={28} />
        <Box sx={{ display: { xs: 'none', md: 'block' }, maxWidth: 420 }}>
          <Typography
            component="p"
            sx={{ fontFamily: fonts.display, fontSize: '2.25rem', fontWeight: 700, lineHeight: 1.15, letterSpacing: '-0.02em' }}
          >
            Every customer request, from the first message to resolved.
          </Typography>
          <Typography sx={{ mt: 2, color: 'band.muted' }}>
            The CompWeb Cloud Support console for the support team.
          </Typography>
        </Box>
      </Box>

      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          px: { xs: 2, sm: 4 },
          py: { xs: 5, md: 6 },
        }}
      >
        <Box sx={{ width: '100%', maxWidth: 400 }}>
          <Typography variant="h1">Log in</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.75, mb: 4 }}>
            Use your support team account.
          </Typography>

          {expired && (
            <Alert severity="info" sx={{ mb: 2.5 }}>
              Your session expired, please log in again.
            </Alert>
          )}
          {error && (
            <Alert severity="error" sx={{ mb: 2.5 }} role="alert">
              {error}
            </Alert>
          )}

          <Box component="form" noValidate onSubmit={handleSubmit} sx={{ display: 'grid', gap: 2.5 }}>
            <TextField
              label="Email"
              type="email"
              name="email"
              autoComplete="username"
              autoFocus
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              error={Boolean(fieldErrors.email)}
              helperText={fieldErrors.email}
              disabled={submitting}
            />
            <TextField
              label="Password"
              type={showPassword ? 'text' : 'password'}
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              error={Boolean(fieldErrors.password)}
              helperText={fieldErrors.password}
              disabled={submitting}
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        edge="end"
                        onClick={() => setShowPassword((shown) => !shown)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        sx={{ width: 44, height: 44 }}
                      >
                        {showPassword ? <VisibilityOffOutlinedIcon /> : <VisibilityOutlinedIcon />}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
            />
            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={submitting}
              startIcon={submitting ? <CircularProgress size={18} color="inherit" aria-hidden /> : null}
              sx={{ mt: 0.5 }}
            >
              {submitting ? 'Logging in…' : 'Log in'}
            </Button>
          </Box>

          {usingMocks && (
            <Alert severity="info" variant="outlined" sx={{ mt: 3 }}>
              Mock data is on. Log in with <strong>admin@compwebsol.in</strong> and <strong>admin123</strong>.
            </Alert>
          )}
          <Box sx={{ mt: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
            <Typography variant="body2" color="text.secondary">
              For CompWeb support staff only.
            </Typography>
            <ThemeToggle color="default" />
          </Box>
        </Box>
      </Box>
    </Box>
  )
}
