import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '../contact.ts'


export default function SiteFooter() {
  return (
    <Box component="footer" sx={{ borderTop: 1, borderColor: 'divider', mt: { xs: 6, md: 10 } }}>
      <Container
        maxWidth={false}
        sx={{
          maxWidth: 1120,
          py: 4,
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        <Box>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            CompWeb Solutions Pvt. Ltd.
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Kalbadevi, Mumbai
          </Typography>
        </Box>
        <Box sx={{ textAlign: { sm: 'right' } }}>
          <Typography variant="body2" color="text.secondary">
            <Link href={`mailto:${SUPPORT_EMAIL}`} color="inherit">
              {SUPPORT_EMAIL}
            </Link>
          </Typography>
          <Typography variant="body2" color="text.secondary">
            <Link href={SUPPORT_PHONE.href} color="inherit">
              {SUPPORT_PHONE.label}
            </Link>
          </Typography>
        </Box>
      </Container>
    </Box>
  )
}
