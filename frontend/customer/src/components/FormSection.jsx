import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'

export default function FormSection({ title, description, children }) {
  return (
    <Box
      component="section"
      sx={{
        px: { xs: 2.5, sm: 4 },
        py: { xs: 3, sm: 3.5 },
        '& + &': { borderTop: 1, borderColor: 'divider' },
      }}
    >
      <Typography variant="h2">{title}</Typography>
      {description && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {description}
        </Typography>
      )}
      <Box
        sx={{
          mt: 2.5,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
          columnGap: 2,
          rowGap: 2.5,
        }}
      >
        {children}
      </Box>
    </Box>
  )
}

