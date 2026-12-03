import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import AppBar from '@mui/material/AppBar'
import Avatar from '@mui/material/Avatar'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Drawer from '@mui/material/Drawer'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Toolbar from '@mui/material/Toolbar'
import Typography from '@mui/material/Typography'
import { alpha } from '@mui/material/styles'
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined'
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined'
import LogoutIcon from '@mui/icons-material/Logout'
import MenuIcon from '@mui/icons-material/Menu'
import { usingMocks } from '../api/client.js'
import { useAuth } from '../auth/AuthContext.js'
import BrandMark from './BrandMark.jsx'

const DRAWER_WIDTH = 232

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: DashboardOutlinedIcon },
  { to: '/tickets', label: 'Support Requests', icon: ConfirmationNumberOutlinedIcon },
]

function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

function Navigation({ onNavigate }) {
  return (
    <List component="nav" aria-label="Main" sx={{ px: 1.5, py: 2 }}>
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
        <ListItemButton
          key={to}
          component={NavLink}
          to={to}
          onClick={onNavigate}
          sx={(theme) => ({
            borderRadius: 1,
            mb: 0.5,
            color: 'text.secondary',
            '& .MuiListItemIcon-root': { color: 'inherit', minWidth: 36 },
            '&.active': {
              bgcolor: alpha(theme.palette.primary.main, 0.08),
              color: 'primary.main',
            },
          })}
        >
          <ListItemIcon>
            <Icon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary={label} slotProps={{ primary: { fontWeight: 500, fontSize: '0.9rem' } }} />
        </ListItemButton>
      ))}
    </List>
  )
}

export default function AdminLayout() {
  const { admin, logout } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <Box
        component="a"
        href="#main"
        sx={{
          position: 'absolute',
          left: 8,
          top: -48,
          zIndex: 2000,
          px: 2,
          py: 1,
          bgcolor: 'background.paper',
          borderRadius: 1,
          '&:focus': { top: 8 },
        }}
      >
        Skip to content
      </Box>

      <AppBar position="fixed" sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }}>
        <Toolbar sx={{ gap: 1.5 }}>
          <IconButton
            color="inherit"
            edge="start"
            aria-label="Open navigation"
            onClick={() => setMobileOpen(true)}
            sx={{ display: { md: 'none' } }}
          >
            <MenuIcon />
          </IconButton>
          <BrandMark inverted />
          <Typography
            component="div"
            sx={{
              fontWeight: 600,
              fontSize: '1.05rem',
              whiteSpace: 'nowrap',
              display: { xs: 'none', sm: 'block' },
            }}
          >
            CompWeb Cloud Support
          </Typography>
          <Typography
            component="div"
            sx={{ opacity: 0.7, fontSize: '0.9rem', display: { xs: 'none', sm: 'block' } }}
          >
            Admin
          </Typography>
          {usingMocks && (
            <Chip
              label="MOCK DATA"
              size="small"
              title="Data comes from src/api/mock.js, not the backend"
              sx={{
                bgcolor: '#fde68a',
                color: '#78350f',
                fontWeight: 700,
                fontSize: '0.7rem',
                letterSpacing: '0.04em',
              }}
            />
          )}

          <Box sx={{ flexGrow: 1 }} />

          {admin && (
            <Box sx={{ display: { xs: 'none', sm: 'flex' }, alignItems: 'center', gap: 1 }}>
              <Avatar
                sx={{ width: 30, height: 30, fontSize: '0.8rem', bgcolor: 'rgba(255,255,255,0.18)' }}
              >
                {initials(admin.name)}
              </Avatar>
              <Typography variant="body2" sx={{ fontWeight: 500 }}>
                {admin.name}
              </Typography>
            </Box>
          )}
          <Button
            color="inherit"
            startIcon={<LogoutIcon />}
            onClick={logout}
            sx={{ ml: 1, display: { xs: 'none', sm: 'inline-flex' } }}
          >
            Logout
          </Button>
          <IconButton
            color="inherit"
            edge="end"
            aria-label="Logout"
            onClick={logout}
            sx={{ display: { sm: 'none' } }}
          >
            <LogoutIcon />
          </IconButton>
        </Toolbar>
      </AppBar>

      <Box component="aside" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', md: 'none' },
            '& .MuiDrawer-paper': { width: DRAWER_WIDTH },
          }}
        >
          <Toolbar />
          <Navigation onNavigate={() => setMobileOpen(false)} />
        </Drawer>
        <Drawer
          variant="permanent"
          open
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' },
          }}
        >
          <Toolbar />
          <Navigation />
        </Drawer>
      </Box>

      <Box
        component="main"
        id="main"
        tabIndex={-1}
        sx={{ flexGrow: 1, minWidth: 0, outline: 'none', px: { xs: 2, sm: 3, lg: 4 }, pb: 6 }}
      >
        <Toolbar />
        <Box sx={{ maxWidth: 1360, mx: 'auto', pt: { xs: 3, sm: 4 } }}>
          <Outlet />
        </Box>
      </Box>
    </Box>
  )
}
