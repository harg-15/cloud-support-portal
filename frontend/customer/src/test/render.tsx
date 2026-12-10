import type { ReactElement } from 'react'
import { render } from '@testing-library/react'
import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import axe from 'axe-core'
import theme from '../theme.ts'

export function renderWithTheme(ui: ReactElement) {
  return render(
    <ThemeProvider theme={theme} noSsr>
      <CssBaseline />
      {ui}
    </ThemeProvider>,
  )
}

// jsdom can't compute colours, so contrast is checked in a real browser by frontend/screenshots
export async function axeViolations(container: Element) {
  const result = await axe.run(container, {
    rules: { 'color-contrast': { enabled: false } },
  })
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)
}
