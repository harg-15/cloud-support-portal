import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import { useColorScheme } from '@mui/material/styles'
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined'
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined'

// Follows the system setting until the user picks a mode; MUI keeps the choice in localStorage
export default function ThemeToggle({ color = 'inherit' }: { color?: 'inherit' | 'default' }) {
  const { mode, systemMode, setMode } = useColorScheme()
  const current = (mode === 'system' ? systemMode : mode) ?? 'light'
  const next = current === 'dark' ? 'light' : 'dark'
  const label = `Switch to ${next} mode`

  return (
    <Tooltip title={label}>
      <IconButton color={color} aria-label={label} onClick={() => setMode(next)} sx={{ width: 44, height: 44 }}>
        {current === 'dark' ? <LightModeOutlinedIcon /> : <DarkModeOutlinedIcon />}
      </IconButton>
    </Tooltip>
  )
}
