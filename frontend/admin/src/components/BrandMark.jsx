import Box from '@mui/material/Box'
import CloudOutlinedIcon from '@mui/icons-material/CloudOutlined'

export default function BrandMark({ size = 32, inverted = false }) {
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        borderRadius: 1,
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0,
        bgcolor: inverted ? 'rgba(255,255,255,0.14)' : 'primary.main',
        color: 'common.white',
      }}
    >
      <CloudOutlinedIcon sx={{ fontSize: size * 0.6 }} />
    </Box>
  )
}
