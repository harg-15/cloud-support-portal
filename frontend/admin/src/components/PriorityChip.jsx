import Chip from '@mui/material/Chip'
import { PRIORITIES } from '../utils/labels.js'

export default function PriorityChip({ priority, size = 'small', suffix = '' }) {
  const { label, color } = PRIORITIES[priority] ?? { label: priority, color: 'default' }
  return <Chip size={size} label={label + suffix} color={color} variant="outlined" />
}
