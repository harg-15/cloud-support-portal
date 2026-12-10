import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Logo from './Logo.tsx'
import ThemeToggle from './ThemeToggle.tsx'

export default function SiteHeader() {
  return (
    <Box component="header" sx={{ bgcolor: 'band.main', color: 'band.text' }}>
      <Container
        maxWidth={false}
        sx={{ maxWidth: 1120, minHeight: 64, display: 'flex', alignItems: 'center', gap: 1.5 }}
      >
        <Logo height={26} />
        <Box
          component="span"
          sx={{
            pl: 1.5,
            borderLeft: '1px solid',
            borderColor: 'rgba(255, 255, 255, 0.35)',
            fontSize: '0.9375rem',
            whiteSpace: 'nowrap',
            color: 'band.muted',
          }}
        >
          Cloud Support
        </Box>
        <Box sx={{ ml: 'auto', mr: -1 }}>
          <ThemeToggle />
        </Box>
      </Container>
    </Box>
  )
}
