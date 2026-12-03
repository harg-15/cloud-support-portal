import Chip from '@mui/material/Chip'
import { PRIORITIES } from '../utils/labels.js'

export default function PriorityChip({ priority, size = 'small' }) {
  const { label, color } = PRIORITIES[priority] ?? { label: priority, color: 'default' }
  return <Chip size={size} label={label} color={color} variant="outlined" />
}
