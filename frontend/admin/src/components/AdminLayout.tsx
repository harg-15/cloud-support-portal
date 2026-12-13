import { useState, type MouseEvent } from 'react'
import { Link as RouterLink, NavLink, Outlet } from 'react-router-dom'
import Avatar from '@mui/material/Avatar'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Divider from '@mui/material/Divider'
import Drawer from '@mui/material/Drawer'
import IconButton from '@mui/material/IconButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined'
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined'
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined'
import LogoutIcon from '@mui/icons-material/Logout'
import ManageAccountsOutlinedIcon from '@mui/icons-material/ManageAccountsOutlined'
import MenuIcon from '@mui/icons-material/Menu'
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore'
import { usingMocks } from '../api/client.ts'
import { useAuth } from '../auth/AuthContext.ts'
import { ACCOUNT_PATH } from '../auth/RequireAuth.tsx'
import { initials } from '../utils/initials.ts'
import Logo from './Logo.tsx'
import ThemeToggle from './ThemeToggle.tsx'

const SIDEBAR_WIDTH = 264

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: DashboardOutlinedIcon },
  { to: '/tickets', label: 'Support Requests', icon: ConfirmationNumberOutlinedIcon },
  { to: '/team', label: 'Team', icon: GroupOutlinedIcon, adminOnly: true },
]

function MockBadge() {
  if (!usingMocks) return null
  return (
    <Box
      component="span"
      title="Data comes from src/api/mock.ts, not the backend"
      sx={{
        px: 0.75,
        border: '1px solid rgba(255, 255, 255, 0.45)',
        borderRadius: 0.5,
        fontSize: '0.75rem',
        fontWeight: 600,
        lineHeight: 1.6,
        whiteSpace: 'nowrap',
        color: 'band.text',
      }}
    >
      Mock data
    </Box>
  )
}

function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  const { admin } = useAuth()
  // Someone with a temporary password can only reach their account page
  if (admin?.mustChangePassword) return null
  const items = NAV_ITEMS.filter((item) => !item.adminOnly || admin?.role === 'ADMIN')
  return (
    <Box component="nav" aria-label="Main" sx={{ px: 1.5 }}>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 0.5 }}>
        {items.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <ButtonBase
              component={NavLink}
              to={to}
              onClick={onNavigate}
              sx={{
                width: '100%',
                justifyContent: 'flex-start',
                gap: 1.5,
                px: 1.5,
                minHeight: 44,
                borderRadius: 1.5,
                color: 'band.muted',
                fontWeight: 500,
                fontSize: '0.9375rem',
                transition: 'background-color 150ms ease-out, color 150ms ease-out',
                '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.08)', color: 'band.text' },
                '&.active': { bgcolor: 'rgba(255, 255, 255, 0.14)', color: 'band.text', fontWeight: 600 },
                '&.Mui-focusVisible': { outline: '2px solid #ffffff', outlineOffset: -2 },
              }}
            >
              <Icon sx={{ fontSize: 20 }} aria-hidden />
              {label}
            </ButtonBase>
          </li>
        ))}
      </Box>
    </Box>
  )
}

/** The signed-in admin, with Log out in a menu */
function UserMenu({ compact = false, onNavigate }: { compact?: boolean; onNavigate?: () => void }) {
  const { admin, logout } = useAuth()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  if (!admin) return null

  const open = (event: MouseEvent<HTMLElement>) => setAnchor(event.currentTarget)
  const avatar = (
    <Avatar
      aria-hidden
      sx={{ width: 32, height: 32, fontSize: '0.8125rem', fontWeight: 600, bgcolor: 'rgba(255, 255, 255, 0.18)', color: 'band.text' }}
    >
      {initials(admin.name)}
    </Avatar>
  )

  return (
    <>
      {compact ? (
        <IconButton aria-label={`${initials(admin.name)}: account menu for ${admin.name}`} aria-haspopup="menu" onClick={open} sx={{ p: 0.5 }}>
          {avatar}
        </IconButton>
      ) : (
        <ButtonBase
          aria-haspopup="menu"
          onClick={open}
          sx={{
            width: '100%',
            justifyContent: 'flex-start',
            gap: 1.25,
            p: 1,
            borderRadius: 1.5,
            textAlign: 'left',
            color: 'band.text',
            '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.08)' },
            '&.Mui-focusVisible': { outline: '2px solid #ffffff', outlineOffset: -2 },
          }}
        >
          {avatar}
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
              {admin.name}
            </Typography>
            <Typography variant="body2" noWrap sx={{ color: 'band.muted', fontSize: '0.8125rem' }}>
              {admin.email}
            </Typography>
          </Box>
          <UnfoldMoreIcon sx={{ fontSize: 18, color: 'band.muted' }} aria-hidden />
        </ButtonBase>
      )}
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={compact ? { vertical: 'bottom', horizontal: 'right' } : { vertical: 'top', horizontal: 'left' }}
        transformOrigin={compact ? { vertical: 'top', horizontal: 'right' } : { vertical: 'bottom', horizontal: 'left' }}
        slotProps={{ paper: { sx: { minWidth: 220, mt: compact ? 1 : -1 } } }}
      >
        <Box sx={{ px: 2, py: 1 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {admin.name}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {admin.email}
          </Typography>
        </Box>
        <Divider />
        <MenuItem
          component={RouterLink}
          to={ACCOUNT_PATH}
          onClick={() => {
            setAnchor(null)
            onNavigate?.()
          }}
          sx={{ minHeight: 44 }}
        >
          <ListItemIcon>
            <ManageAccountsOutlinedIcon fontSize="small" />
          </ListItemIcon>
          Your account
        </MenuItem>
        <MenuItem
          onClick={() => {
            setAnchor(null)
            logout()
          }}
          sx={{ minHeight: 44 }}
        >
          <ListItemIcon>
            <LogoutIcon fontSize="small" />
          </ListItemIcon>
          Log out
        </MenuItem>
      </Menu>
    </>
  )
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'band.main',
        color: 'band.text',
      }}
    >
      <Box sx={{ px: 2.5, pt: 3, pb: 3 }}>
        <Logo variant="white" height={26} />
        <Box sx={{ mt: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="body2" sx={{ color: 'band.muted' }}>
            Cloud Support Admin
          </Typography>
          <MockBadge />
        </Box>
      </Box>
      <Navigation onNavigate={onNavigate} />
      <Box sx={{ mt: 'auto', p: 1.5, display: 'grid', gap: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pl: 1.5 }}>
          <Typography variant="body2" sx={{ color: 'band.muted' }}>
            Appearance
          </Typography>
          <ThemeToggle />
        </Box>
        <Divider sx={{ borderColor: 'rgba(255, 255, 255, 0.12)' }} />
        <UserMenu onNavigate={onNavigate} />
      </Box>
    </Box>
  )
}

export default function AdminLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false)

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <Box
        component="a"
        href="#main"
        sx={{
          position: 'absolute',
          left: 8,
          top: -64,
          zIndex: 2000,
          px: 2,
          py: 1.25,
          bgcolor: 'background.paper',
          color: 'primary.main',
          fontWeight: 600,
          borderRadius: 1,
          '&:focus': { top: 8 },
        }}
      >
        Skip to content
      </Box>

      {/* Phones and tablets: a top bar, with the sidebar in a drawer */}
      <Box
        component="header"
        sx={{
          display: { xs: 'flex', md: 'none' },
          position: 'fixed',
          inset: '0 0 auto 0',
          zIndex: (theme) => theme.zIndex.appBar,
          height: 56,
          alignItems: 'center',
          gap: 1,
          px: 1,
          bgcolor: 'band.main',
          color: 'band.text',
        }}
      >
        <IconButton color="inherit" aria-label="Open navigation" onClick={() => setDrawerOpen(true)} sx={{ width: 44, height: 44 }}>
          <MenuIcon />
        </IconButton>
        <Logo variant="white" height={22} />
        <MockBadge />
        <Box sx={{ flex: 1 }} />
        <ThemeToggle />
        <UserMenu compact />
      </Box>

      <Drawer
        variant="temporary"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{ display: { xs: 'block', md: 'none' }, '& .MuiDrawer-paper': { width: SIDEBAR_WIDTH, border: 0 } }}
      >
        <Sidebar onNavigate={() => setDrawerOpen(false)} />
      </Drawer>

      <Box
        component="aside"
        aria-label="Sidebar"
        sx={{ display: { xs: 'none', md: 'block' }, width: SIDEBAR_WIDTH, flexShrink: 0, bgcolor: 'band.main' }}
      >
        <Box sx={{ position: 'sticky', top: 0, height: '100vh' }}>
          <Sidebar />
        </Box>
      </Box>

      <Box
        component="main"
        id="main"
        tabIndex={-1}
        sx={{ flexGrow: 1, minWidth: 0, outline: 'none', px: { xs: 2, sm: 3, lg: 5 }, pt: { xs: 9, md: 5 }, pb: 8 }}
      >
        <Box sx={{ maxWidth: 1280, mx: 'auto' }}>
          <Outlet />
        </Box>
      </Box>
    </Box>
  )
}
