import { render } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import App from '../App.jsx'
import client from '../api/client.js'
import mockAdapter, { resetMockData } from '../api/mock.js'

client.defaults.adapter = mockAdapter

export function signIn() {
  const expiresAt = Date.now() + 3600_000
  sessionStorage.setItem(
    'support-admin.session',
    JSON.stringify({
      token: `mock.${expiresAt}`,
      admin: { id: 1, name: 'Support Admin', email: 'admin@compwebsol.in' },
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
export function renderApp(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <CurrentUrl />
    </MemoryRouter>,
  )
}
