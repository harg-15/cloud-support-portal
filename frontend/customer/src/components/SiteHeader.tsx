import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Container from '@mui/material/Container'
import Logo from './Logo.tsx'
import ThemeToggle from './ThemeToggle.tsx'

export default function SiteHeader({ checking = false }: { checking?: boolean }) {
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
            // On phones the logo and the page link are enough; this label would push the header wider than the screen
            display: { xs: 'none', sm: 'inline' },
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
        <Box sx={{ ml: 'auto', mr: -1, display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Link
            href={checking ? '/' : '/status'}
            underline="hover"
            sx={{ color: 'band.text', fontSize: '0.9375rem', fontWeight: 500, px: 1, py: 1.25, whiteSpace: 'nowrap' }}
          >
            {checking ? 'New request' : 'Check a request'}
          </Link>
          <ThemeToggle />
        </Box>
      </Container>
    </Box>
  )
}
