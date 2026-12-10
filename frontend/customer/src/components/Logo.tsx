import Box from '@mui/material/Box'
import whiteLogo from '../assets/compweb-logo-white.png'

export default function Logo({ height = 32 }: { height?: number }) {
  return (
    <Box
      component="img"
      src={whiteLogo}
      alt="CompWeb Solutions"
      // Sized up front from the PNG's 192x44, so nothing shifts while it loads
      width={Math.round((height * 192) / 44)}
      height={height}
      sx={{ display: 'block', height, width: 'auto', aspectRatio: '192 / 44', alignSelf: 'center', objectFit: 'contain', flexShrink: 0 }}
    />
  )
}
