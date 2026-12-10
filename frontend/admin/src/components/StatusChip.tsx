import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import type { TicketStatus } from '../types.ts'
import { STATUSES, toneSx } from '../utils/labels.ts'

interface Props {
  status: TicketStatus
  size?: 'small' | 'medium'
}

export default function StatusChip({ status, size = 'small' }: Props) {
  const { label, tone } = STATUSES[status] ?? { label: status, tone: STATUSES.CLOSED.tone }

  return (
    <Chip
      size="small"
      label={label}
      icon={
        <Box
          component="span"
          aria-hidden
          sx={[
            { width: 6, height: 6, borderRadius: '50%', flexShrink: 0 },
            ...(toneSx(tone, { bgcolor: 'dot' })),
          ]}
        />
      }
      sx={[
        {
          height: size === 'medium' ? 26 : 22,
          borderRadius: 999,
          border: '1px solid',
          fontSize: size === 'medium' ? '0.8125rem' : '0.75rem',
          fontWeight: 600,
          '& .MuiChip-icon': { ml: 1, mr: -0.25 },
          '& .MuiChip-label': { px: 1 },
        },
        ...(toneSx(tone, { bgcolor: 'background', color: 'text', borderColor: 'border' })),
      ]}
    />
  )
}
