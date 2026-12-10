import Chip from '@mui/material/Chip'
import { PRIORITIES } from '../utils/labels.js'

export default function PriorityChip({ priority, size = 'small', suffix = '' }) {
  const { label, tone } = PRIORITIES[priority] ?? { label: priority, tone: PRIORITIES.LOW.tone }

  return (
    <Chip
      size="small"
      variant="outlined"
      label={label + suffix}
      sx={{
        height: size === 'medium' ? 26 : 22,
        borderRadius: 1,
        color: tone.text,
        borderColor: tone.border,
        bgcolor: 'background.paper',
        fontSize: size === 'medium' ? '0.8125rem' : '0.75rem',
        fontWeight: 500,
        '& .MuiChip-label': { px: 1 },
      }}
    />
  )
}
