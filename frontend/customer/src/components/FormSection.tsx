import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { fonts } from '../theme.ts'

interface Props {
  id: string
  step: number
  title: string
  description: string
  children: ReactNode
}

export default function FormSection({ id, step, title, description, children }: Props) {
  return (
    <Box
      component="section"
      id={id}
      aria-labelledby={`${id}-title`}
      sx={{
        px: { xs: 2.5, sm: 4 },
        py: { xs: 3, sm: 4 },
        scrollMarginTop: 16,
        '& + &': { borderTop: 1, borderColor: 'divider' },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1.25 }}>
        <Box
          component="span"
          aria-hidden
          sx={{
            fontFamily: fonts.display,
            fontWeight: 700,
            fontSize: '1.25rem',
            color: 'primary.main',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {step}
        </Box>
        <Typography variant="h2" id={`${id}-title`}>
          {title}
        </Typography>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
        {description}
      </Typography>
      <Box
        sx={{
          mt: 3,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
          columnGap: 2,
          rowGap: 2.5,
        }}
      >
        {children}
      </Box>
    </Box>
  )
}
