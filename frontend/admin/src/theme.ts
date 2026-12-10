import { createTheme } from '@mui/material/styles'

export const fonts = {
  body: '"Inter Variable", "Inter Fallback", system-ui, sans-serif',
  display: '"Bricolage Grotesque Variable", "Bricolage Fallback", system-ui, sans-serif',
}

declare module '@mui/material/styles' {
  interface Palette {
    band: { main: string; text: string; muted: string }
    field: { border: string; background: string }
  }
  interface PaletteOptions {
    band?: { main: string; text: string; muted: string }
    field?: { border: string; background: string }
  }
}

const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'class' },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: '#491e72', dark: '#36155a', light: '#6b3f99', contrastText: '#ffffff' },
        secondary: { main: '#1b7a4a' },
        success: { main: '#1b7a4a' },
        error: { main: '#b3261e' },
        warning: { main: '#8a5a00' },
        background: { default: '#f6f4f9', paper: '#ffffff' },
        text: { primary: '#1d1a24', secondary: '#5c5668' },
        divider: '#e3dfe9',
        band: { main: '#3a175c', text: '#ffffff', muted: '#d9cbe8' },
        field: { border: '#8e8799', background: '#ffffff' },
      },
    },
    dark: {
      palette: {
        primary: { main: '#c9a7ef', dark: '#dcc6f5', light: '#e6d6f8', contrastText: '#1d1a24' },
        secondary: { main: '#6fd3a0' },
        success: { main: '#6fd3a0' },
        error: { main: '#ffb4ab' },
        warning: { main: '#ffd27a' },
        background: { default: '#15121b', paper: '#1e1926' },
        text: { primary: '#ece8f2', secondary: '#aca4b8' },
        divider: '#302a3a',
        band: { main: '#1b1424', text: '#ffffff', muted: '#c4b8d4' },
        field: { border: '#7a7286', background: '#191520' },
      },
    },
  },
  shape: { borderRadius: 6 },
  typography: {
    fontFamily: fonts.body,
    h1: {
      fontFamily: fonts.display,
      fontSize: '1.75rem',
      fontWeight: 650,
      lineHeight: 1.2,
      letterSpacing: '-0.015em',
    },
    h2: { fontFamily: fonts.display, fontSize: '1.125rem', fontWeight: 600, lineHeight: 1.3 },
    h3: { fontSize: '1rem', fontWeight: 600, lineHeight: 1.4 },
    body1: { lineHeight: 1.6 },
    body2: { lineHeight: 1.5 },
    caption: { fontSize: '0.8125rem', fontWeight: 500, lineHeight: 1.45 },
    button: { textTransform: 'none', fontWeight: 600, letterSpacing: 0 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: (theme) => ({
        body: { WebkitFontSmoothing: 'antialiased' },
        ':focus-visible': { outline: `2px solid ${theme.vars.palette.primary.main}`, outlineOffset: 2 },
      }),
    },
    MuiAppBar: { defaultProps: { elevation: 0 } },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      // MUI lightens dark-mode paper with a white overlay; the palette already has the shade we want
      styleOverrides: { root: { backgroundImage: 'none' } },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { minHeight: 44, paddingInline: 18 },
        sizeSmall: { minHeight: 36, paddingInline: 12 },
        sizeLarge: { minHeight: 48, fontSize: '1rem', paddingInline: 24 },
      },
    },
    MuiTextField: { defaultProps: { fullWidth: true } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: ({ theme }) => ({
          backgroundColor: theme.vars.palette.field.background,
          '&:not(.Mui-error):not(.Mui-focused):not(.Mui-disabled) .MuiOutlinedInput-notchedOutline': {
            borderColor: theme.vars.palette.field.border,
          },
          '&:hover:not(.Mui-error):not(.Mui-focused):not(.Mui-disabled) .MuiOutlinedInput-notchedOutline': {
            borderColor: theme.vars.palette.text.primary,
          },
        }),
      },
    },
    MuiFormHelperText: { styleOverrides: { root: { marginInline: 2, fontSize: '0.8125rem' } } },
    MuiChip: { styleOverrides: { root: { fontWeight: 500 } } },
    MuiAlert: { styleOverrides: { root: { borderRadius: 12 } } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 16 } } },
    MuiDialogTitle: {
      styleOverrides: { root: { fontFamily: fonts.display, fontSize: '1.25rem', fontWeight: 600, lineHeight: 1.3 } },
    },
    MuiDialogActions: { styleOverrides: { root: { padding: '16px 24px', gap: 8 } } },
    MuiMenu: { styleOverrides: { paper: { borderRadius: 12 } } },
    MuiTooltip: { styleOverrides: { tooltip: { fontSize: '0.8125rem' } } },
  },
})

export default theme
