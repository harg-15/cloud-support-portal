import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import { STATUSES } from '../utils/labels.js'

export default function StatusChip({ status, size = 'small' }) {
  const { label, tone } = STATUSES[status] ?? { label: status, tone: STATUSES.CLOSED.tone }

  return (
    <Chip
      size="small"
      label={label}
      icon={
        <Box
          component="span"
          aria-hidden
          sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: tone.dot, flexShrink: 0 }}
        />
      }
      sx={{
        height: size === 'medium' ? 26 : 22,
        borderRadius: 1,
        bgcolor: tone.background,
        color: tone.text,
        border: '1px solid',
        borderColor: tone.border,
        fontSize: size === 'medium' ? '0.8125rem' : '0.75rem',
        fontWeight: 600,
        '& .MuiChip-icon': { ml: 1, mr: -0.25 },
        '& .MuiChip-label': { px: 1 },
      }}
    />
  )
}
