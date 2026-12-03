import AppBar from '@mui/material/AppBar'
import Box from '@mui/material/Box'
import Toolbar from '@mui/material/Toolbar'
import Typography from '@mui/material/Typography'
import CloudOutlinedIcon from '@mui/icons-material/CloudOutlined'

export default function AppHeader() {
  return (
    <AppBar position="static" color="primary">
      <Toolbar sx={{ gap: 1.25 }}>
        <CloudOutlinedIcon aria-hidden />
        <Typography component="div" sx={{ fontWeight: 600, fontSize: '1.05rem' }}>
          CompWeb Cloud Support
        </Typography>
        <Box sx={{ flexGrow: 1 }} />
      </Toolbar>
    </AppBar>
  )
}
