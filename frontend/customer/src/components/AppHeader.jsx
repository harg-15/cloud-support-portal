import AppBar from '@mui/material/AppBar'
import Box from '@mui/material/Box'
import Toolbar from '@mui/material/Toolbar'
import Logo from './Logo.jsx'

export default function AppHeader() {
  return (
    <AppBar position="static" color="primary">
      <Toolbar sx={{ gap: 1.5 }}>
        <Logo height={26} />
        <Box
          component="span"
          sx={{
            pl: 1.5,
            borderLeft: '1px solid rgba(255,255,255,0.35)',
            fontSize: '0.9375rem',
            lineHeight: 1.4,
            whiteSpace: 'nowrap',
            opacity: 0.9,
          }}
        >
          Cloud Support
        </Box>
      </Toolbar>
    </AppBar>
  )
}
