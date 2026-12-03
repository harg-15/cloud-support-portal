import Box from '@mui/material/Box'

/** Label/value pairs as a description list. Pass `[label, value]` tuples. */
export default function DetailList({ items }) {
  return (
    <Box
      component="dl"
      sx={{
        m: 0,
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: 'minmax(110px, auto) 1fr' },
        columnGap: 2,
        rowGap: { xs: 0.25, sm: 1.25 },
        typography: 'body2',
      }}
    >
      {items.map(([label, value]) => (
        <Box key={label} sx={{ display: 'contents' }}>
          <Box component="dt" sx={{ color: 'text.secondary', mt: { xs: 1, sm: 0 } }}>
            {label}
          </Box>
          <Box component="dd" sx={{ m: 0, minWidth: 0, overflowWrap: 'anywhere' }}>
            {value}
          </Box>
        </Box>
      ))}
    </Box>
  )
}
