import Box from '@mui/material/Box'
import whiteLogo from '../assets/compweb-logo-white.png'

export default function Logo({ height = 32 }) {
  return (
    <Box
      component="img"
      src={whiteLogo}
      alt="CompWeb Solutions"
      sx={{ display: 'block', height, width: 'auto', flexShrink: 0 }}
    />
  )
}
