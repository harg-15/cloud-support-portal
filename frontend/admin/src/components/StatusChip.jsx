import Chip from '@mui/material/Chip'
import { alpha } from '@mui/material/styles'
import { STATUSES } from '../utils/labels.js'

export default function StatusChip({ status, size = 'small' }) {
  const { label, color } = STATUSES[status] ?? { label: status, color: 'default' }

  return (
    <Chip
      size={size}
      label={label}
      sx={(theme) => {
        const tone = color === 'default' ? null : theme.palette[color]
        return {
          bgcolor: tone ? alpha(tone.main, 0.12) : theme.palette.grey[200],
          color: tone ? tone.dark : theme.palette.grey[800],
          fontWeight: 600,
        }
      }}
    />
  )
}
