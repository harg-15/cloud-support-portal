import { Link as RouterLink } from 'react-router-dom'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import Logo from '../components/Logo.tsx'

export default function NotFoundPage() {
  return (
    <Box
      component="main"
      sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', bgcolor: 'background.default', p: 2 }}
    >
      <Box
        sx={{
          width: '100%',
          maxWidth: 440,
          borderRadius: 4,
          overflow: 'hidden',
          bgcolor: 'background.paper',
          border: 1,
          borderColor: 'divider',
          boxShadow: '0 24px 48px -24px rgba(29, 10, 48, 0.35)',
        }}
      >
        <Box sx={{ bgcolor: 'band.main', px: 4, py: 3, display: 'flex', alignItems: 'center' }}>
          <Logo variant="white" height={28} />
        </Box>
        <Box sx={{ px: 4, pt: 4, pb: 4 }}>
          <Typography color="text.secondary">Error 404</Typography>
          <Typography variant="h1" sx={{ mt: 0.5 }}>
            Page not found
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 1, mb: 3 }}>
            The page you were looking for doesn't exist or has moved. Check the address, or carry on from one of
            these.
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
            <Button component={RouterLink} to="/dashboard" variant="contained">
              Go to dashboard
            </Button>
            <Button component={RouterLink} to="/tickets" variant="outlined">
              Support requests
            </Button>
          </Box>
        </Box>
      </Box>
    </Box>
  )
}
