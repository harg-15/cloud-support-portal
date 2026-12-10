import Chip from '@mui/material/Chip'
import type { Priority } from '../types.ts'
import { PRIORITIES, toneSx } from '../utils/labels.ts'

interface Props {
  priority: Priority
  size?: 'small' | 'medium'
  suffix?: string
}

export default function PriorityChip({ priority, size = 'small', suffix = '' }: Props) {
  const { label, tone } = PRIORITIES[priority] ?? { label: priority, tone: PRIORITIES.LOW.tone }

  return (
    <Chip
      size="small"
      variant="outlined"
      label={label + suffix}
      sx={[
        {
          height: size === 'medium' ? 26 : 22,
          borderRadius: 999,
          bgcolor: 'transparent',
          fontSize: size === 'medium' ? '0.8125rem' : '0.75rem',
          fontWeight: 500,
          '& .MuiChip-label': { px: 1 },
        },
        ...(toneSx(tone, { color: 'text', borderColor: 'border' })),
      ]}
    />
  )
}
