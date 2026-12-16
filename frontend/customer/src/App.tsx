import Box from '@mui/material/Box'
import ChatWidget from './chat/ChatWidget.tsx'
import SiteFooter from './components/SiteFooter.tsx'
import SiteHeader from './components/SiteHeader.tsx'
import CheckStatusPage from './pages/CheckStatusPage.tsx'
import SubmitRequestPage from './pages/SubmitRequestPage.tsx'

export default function App() {
  // Two pages, so plain paths are enough; nginx serves index.html for both
  const checking = window.location.pathname.replace(/\/+$/, '') === '/status'
  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      <Box
        component="a"
        href="#main"
        sx={{
          position: 'absolute',
          left: 16,
          top: -64,
          zIndex: 10,
          px: 2,
          py: 1.25,
          borderRadius: 1,
          bgcolor: 'background.paper',
          color: 'primary.main',
          fontWeight: 600,
          '&:focus': { top: 12 },
        }}
      >
        {checking ? 'Skip to the content' : 'Skip to the form'}
      </Box>
      <SiteHeader checking={checking} />
      <Box component="main" id="main" tabIndex={-1} sx={{ flex: 1, outline: 'none' }}>
        {checking ? <CheckStatusPage /> : <SubmitRequestPage />}
      </Box>
      <SiteFooter />
      <ChatWidget />
    </Box>
  )
}
