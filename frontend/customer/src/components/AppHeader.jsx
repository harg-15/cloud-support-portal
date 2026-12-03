import AppBar from '@mui/material/AppBar'
import Toolbar from '@mui/material/Toolbar'
import Wordmark from './Wordmark.jsx'

export default function AppHeader() {
  return (
    <AppBar position="static" color="primary">
      <Toolbar>
        <Wordmark inverted />
      </Toolbar>
    </AppBar>
  )
}
