import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import AppHeader from './components/AppHeader.jsx'
import SubmitRequestPage from './pages/SubmitRequestPage.jsx'

export default function App() {
  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppHeader />
      <Container component="main" maxWidth={false} sx={{ maxWidth: 792, py: { xs: 3, sm: 5 } }}>
        <SubmitRequestPage />
      </Container>
    </Box>
  )
}
