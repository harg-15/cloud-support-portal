import Chip from '@mui/material/Chip'
import { toneSx, type Tone } from '../utils/labels.ts'

/** A small coloured label, like the status chips, for any value with a tone */
export default function ToneChip({ label, tone }: { label: string; tone: Tone }) {
  return (
    <Chip
      size="small"
      label={label}
      sx={[
        {
          height: 22,
          borderRadius: 999,
          border: '1px solid',
          fontSize: '0.75rem',
          fontWeight: 600,
          '& .MuiChip-label': { px: 1 },
        },
        ...toneSx(tone, { bgcolor: 'background', color: 'text', borderColor: 'border' }),
      ]}
    />
  )
}
