import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import type { RequestDraft } from './draft.ts'
import { COMPLAINT_TYPES, PRIORITIES } from '../utils/validation.ts'

const label = (options: { value: string; label: string }[], value: string) =>
  options.find((option) => option.value === value)?.label ?? value

/** A request the assistant prepared. Continue fills in the form; the customer checks and sends it. */
export default function DraftCard({ draft, onContinue }: { draft: RequestDraft; onContinue: () => void }) {
  const [open, setOpen] = useState(false)
  const long = draft.description.length > 220
  return (
    <Box
      sx={{
        mt: 1,
        borderRadius: 2.5,
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        overflow: 'hidden',
      }}
    >
      <Box sx={{ px: 1.75, pt: 1.5, pb: 1.25 }}>
        <Typography variant="caption" color="text.secondary">Request ready for you to check</Typography>
        <Typography sx={{ fontWeight: 600, lineHeight: 1.35, mt: 0.25 }}>{draft.subject}</Typography>
        <Box sx={{ display: 'flex', gap: 0.75, mt: 1, flexWrap: 'wrap' }}>
          <Box component="span" sx={tag}>{label(COMPLAINT_TYPES, draft.complaintType)}</Box>
          <Box component="span" sx={{ ...tag, ...(draft.priority === 'HIGH' ? highTag : {}) }}>
            {label(PRIORITIES, draft.priority)} priority
          </Box>
        </Box>
        {draft.description && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1, whiteSpace: 'pre-line' }}>
            {long && !open ? `${draft.description.slice(0, 219)}…` : draft.description}
            {long && (
              <Button size="small" onClick={() => setOpen(!open)} sx={{ minHeight: 0, p: 0, ml: 0.5, verticalAlign: 'baseline' }}>
                {open ? 'Show less' : 'Show all'}
              </Button>
            )}
          </Typography>
        )}
      </Box>
      <Box sx={{ px: 1.75, py: 1.25, borderTop: '1px solid', borderColor: 'divider', bgcolor: 'action.hover' }}>
        <Button variant="contained" size="small" fullWidth endIcon={<ArrowForwardIcon />} onClick={onContinue}>
          Continue to the request form
        </Button>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75, textAlign: 'center' }}>
          You add your contact details and send it yourself.
        </Typography>
      </Box>
    </Box>
  )
}

const tag = {
  px: 1,
  py: 0.25,
  borderRadius: 999,
  fontSize: '0.75rem',
  fontWeight: 600,
  bgcolor: 'action.selected',
}

const highTag = { bgcolor: '#fde7e5', color: '#a3241b' }
