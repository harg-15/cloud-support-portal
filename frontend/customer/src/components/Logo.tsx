import Box from '@mui/material/Box'
import whiteLogo from '../assets/compweb-logo-white.png'

export default function Logo({ height = 32 }: { height?: number }) {
  return (
    <Box
      component="img"
      src={whiteLogo}
      alt="CompWeb Solutions"
      // The PNG is 4.4 times wider than it is tall; a fixed width avoids a shift while it loads
      width={Math.round(height * 4.4)}
      height={height}
      sx={{ display: 'block', height, width: 'auto', flexShrink: 0 }}
    />
  )
}
