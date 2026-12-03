import Box from '@mui/material/Box'

// Text-only logo. "Cloud Support" drops off on very narrow screens.
export default function Wordmark({ inverted = false, compact = false }) {
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'baseline',
        gap: 0.75,
        whiteSpace: 'nowrap',
        fontSize: '1.0625rem',
        letterSpacing: '-0.01em',
        color: inverted ? 'common.white' : 'text.primary',
      }}
    >
      <Box component="span" sx={{ fontWeight: 700 }}>
        CompWeb
      </Box>
      <Box
        component="span"
        sx={{
          fontWeight: 400,
          opacity: inverted ? 0.8 : 0.65,
          display: compact ? { xs: 'none', sm: 'inline' } : 'inline',
        }}
      >
        Cloud Support
      </Box>
    </Box>
  )
}
