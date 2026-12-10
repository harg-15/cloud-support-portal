import Box from '@mui/material/Box'
import colourLogo from '../assets/compweb-logo.png'
import whiteLogo from '../assets/compweb-logo-white.png'

const LOGOS = {
  // The compact logo for purple backgrounds, and the full one for light backgrounds
  white: { src: whiteLogo, ratio: 192 / 44 },
  colour: { src: colourLogo, ratio: 200 / 76 },
}

export default function Logo({ variant = 'colour', height = 32 }: { variant?: keyof typeof LOGOS; height?: number }) {
  const { src, ratio } = LOGOS[variant]
  return (
    <Box
      component="img"
      src={src}
      alt="CompWeb Solutions"
      width={Math.round(height * ratio)}
      height={height}
      sx={{ display: 'block', height, width: 'auto', aspectRatio: `${ratio}`, alignSelf: 'flex-start', objectFit: 'contain', flexShrink: 0 }}
    />
  )
}
