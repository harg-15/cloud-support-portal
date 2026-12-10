import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { keyframes } from '@mui/material/styles'

const CYCLE_S = 9

// Each status shows for a third of the cycle, then hands over to the next
const show = keyframes`
  0%, 28% { opacity: 1; transform: none; }
  33%, 95% { opacity: 0; transform: translateY(-6px); }
  100% { opacity: 1; transform: none; }
`

const fill = keyframes`
  0% { width: 33.3%; }
  33% { width: 66.6%; }
  66%, 95% { width: 100%; }
  100% { width: 33.3%; }
`

const STEPS = [
  { label: 'Open', colour: '#1d4ed8', background: '#eff6ff', delay: 0 },
  { label: 'In progress', colour: '#92400e', background: '#fffbeb', delay: (-2 * CYCLE_S) / 3 },
  { label: 'Resolved', colour: '#166534', background: '#f0fdf4', delay: -CYCLE_S / 3 },
]

/** A small card on the hero photo that walks a request through its statuses. Decorative. */
export default function StatusPreview() {
  return (
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        left: -28,
        bottom: 24,
        width: 220,
        p: 2,
        borderRadius: 3,
        bgcolor: '#ffffff',
        color: '#1d1a24',
        boxShadow: '0 18px 40px -12px rgba(10, 4, 20, 0.55)',
      }}
    >
      <Typography sx={{ fontSize: '0.8125rem', color: '#5c5668' }}>Your request</Typography>
      <Box sx={{ position: 'relative', height: 28, mt: 0.75 }}>
        {STEPS.map((step, index) => (
          <Box
            key={step.label}
            sx={{
              position: 'absolute',
              inset: '0 auto 0 0',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.75,
              px: 1.25,
              borderRadius: 999,
              fontSize: '0.875rem',
              fontWeight: 600,
              color: step.colour,
              bgcolor: step.background,
              animation: `${show} ${CYCLE_S}s ease-in-out ${step.delay}s infinite`,
              '@media (prefers-reduced-motion: reduce)': { animation: 'none', opacity: index === 2 ? 1 : 0 },
            }}
          >
            <Box component="span" sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'currentColor' }} />
            {step.label}
          </Box>
        ))}
      </Box>
      <Box sx={{ mt: 1.5, height: 4, borderRadius: 2, bgcolor: '#ece8f2', overflow: 'hidden' }}>
        <Box
          sx={{
            height: '100%',
            width: '100%',
            borderRadius: 2,
            bgcolor: '#491e72',
            animation: `${fill} ${CYCLE_S}s ease-in-out infinite`,
            '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
          }}
        />
      </Box>
    </Box>
  )
}
