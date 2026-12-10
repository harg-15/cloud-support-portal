import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import CheckIcon from '@mui/icons-material/Check'
import { fonts } from '../theme.ts'
import { completedCount, type SectionProgress } from '../utils/progress.ts'

function remainingText(remaining: number) {
  if (remaining === 0) return 'Complete'
  return remaining === 1 ? '1 field to go' : `${remaining} fields to go`
}

export default function FormProgress({ sections }: { sections: SectionProgress[] }) {
  return (
    <Box component="nav" aria-label="Form progress">
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {completedCount(sections)} of {sections.length} sections complete
      </Typography>
      <Box component="ol" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 0.5 }}>
        {sections.map((section, index) => {
          const done = section.remaining === 0
          return (
            <li key={section.id}>
              <Link
                href={`#${section.id}`}
                underline="none"
                color="inherit"
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.5,
                  py: 1,
                  px: 1,
                  mx: -1,
                  borderRadius: 1.5,
                  '&:hover': { bgcolor: 'action.hover' },
                }}
              >
                <Box
                  aria-hidden
                  sx={{
                    width: 32,
                    height: 32,
                    flexShrink: 0,
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                    fontFamily: fonts.display,
                    fontWeight: 700,
                    border: 2,
                    transition: 'background-color 150ms ease-out, border-color 150ms ease-out',
                    ...(done
                      ? { bgcolor: 'success.main', borderColor: 'success.main', color: 'background.paper' }
                      : { borderColor: 'field.border', color: 'text.secondary' }),
                  }}
                >
                  {done ? <CheckIcon sx={{ fontSize: 18 }} /> : index + 1}
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography component="span" sx={{ display: 'block', fontWeight: 600, lineHeight: 1.3 }}>
                    {section.title}
                  </Typography>
                  <Typography
                    component="span"
                    variant="body2"
                    sx={{ display: 'block', color: done ? 'success.main' : 'text.secondary' }}
                  >
                    {remainingText(section.remaining)}
                  </Typography>
                </Box>
              </Link>
            </li>
          )
        })}
      </Box>
    </Box>
  )
}
