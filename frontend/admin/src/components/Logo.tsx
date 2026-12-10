import Box from '@mui/material/Box'
import colourLogo from '../assets/compweb-logo.png'
import whiteLogo from '../assets/compweb-logo-white.png'

// "white" is the compact logo for the purple app bar, "colour" the full one for light backgrounds
export default function Logo({ variant = 'colour', height = 32 }) {
  return (
    <Box
      component="img"
      src={variant === 'white' ? whiteLogo : colourLogo}
      alt="CompWeb Solutions"
      sx={{ display: 'block', height, width: 'auto', flexShrink: 0 }}
    />
  )
}
