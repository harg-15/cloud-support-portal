import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import type { SxProps, Theme } from '@mui/material/styles'

interface Props {
  title: string
  action?: ReactNode
  children: ReactNode
  sx?: SxProps<Theme>
  padded?: boolean
}

export default function SectionCard({ title, action, children, sx, padded = true }: Props) {
  const headingId = `section-${title.toLowerCase().replace(/\W+/g, '-')}`
  return (
    <Paper
      variant="outlined"
      component="section"
      aria-labelledby={headingId}
      sx={[{ borderRadius: 3, overflow: 'hidden' }, ...(Array.isArray(sx) ? sx : [sx])]}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
          px: { xs: 2, sm: 2.5 },
          py: 1.5,
          minHeight: 56,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Typography variant="h2" id={headingId}>
          {title}
        </Typography>
        {action}
      </Box>
      <Box sx={padded ? { p: { xs: 2, sm: 2.5 } } : undefined}>{children}</Box>
    </Paper>
  )
}
