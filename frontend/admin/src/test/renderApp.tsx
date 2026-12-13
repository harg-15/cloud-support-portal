import { render } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import App from '../App.tsx'
import client from '../api/client.ts'
import mockAdapter, { resetMockData } from '../api/mock.ts'
import theme from '../theme.ts'

client.defaults.adapter = mockAdapter

export function signIn() {
  const expiresAt = Date.now() + 3600_000
  sessionStorage.setItem(
    'support-admin.session',
    JSON.stringify({
      token: `mock.${expiresAt}`,
      admin: { id: 1, name: 'Support Admin', email: 'admin@compwebsol.in', role: 'ADMIN', mustChangePassword: false },
      expiresAt,
    }),
  )
}

function CurrentUrl() {
  const location = useLocation()
  return <output data-testid="url">{location.pathname + location.search}</output>
}

/** Fresh mock data and a signed-in session; call before rendering or querying. */
export function resetApp({ signedIn = true } = {}) {
  resetMockData()
  if (signedIn) signIn()
}

/** Renders the whole app at `path`. Call resetApp() first. */
export function renderApp(path: string) {
  return render(
    <ThemeProvider theme={theme} noSsr>
      <CssBaseline />
      <MemoryRouter initialEntries={[path]}>
        <App />
        <CurrentUrl />
      </MemoryRouter>
    </ThemeProvider>,
  )
}

/** Makes MUI's breakpoints see a screen of the given width */
export function matchViewport(width: number) {
  window.matchMedia = (query: string) => {
    const max = /max-width:\s*([\d.]+)px/.exec(query)
    const min = /min-width:\s*([\d.]+)px/.exec(query)
    const matches = (!max || width <= Number(max[1])) && (!min || width >= Number(min[1]))
    return {
      matches,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }
  }
}

// jsdom can't compute colours, so contrast is checked in a real browser by frontend/screenshots
export async function axeViolations(container: Element = document.body) {
  const { default: axe } = await import('axe-core')
  const result = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)
}
