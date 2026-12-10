import type { ReactNode } from 'react'
import Box from '@mui/material/Box'

/** Label/value pairs as a description list */
export default function DetailList({ items }: { items: [string, ReactNode][] }) {
  return (
    <Box component="dl" sx={{ m: 0, typography: 'body2' }}>
      {items.map(([label, value]) => (
        <Box
          key={label}
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'minmax(104px, auto) 1fr' },
            columnGap: 2,
            rowGap: 0.25,
            py: 1,
            '& + &': { borderTop: 1, borderColor: 'divider' },
            '&:first-of-type': { pt: 0 },
            '&:last-of-type': { pb: 0 },
          }}
        >
          <Box component="dt" sx={{ color: 'text.secondary' }}>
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
