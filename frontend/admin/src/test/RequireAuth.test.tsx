import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { login } from '../api/auth.ts'
import AuthProvider from '../auth/AuthProvider.tsx'
import RequireAuth from '../auth/RequireAuth.tsx'
import LoginPage from '../pages/LoginPage.tsx'

vi.mock('../api/auth.ts', () => ({ login: vi.fn() }))

function CurrentLocation() {
  const location = useLocation()
  return <p>Tickets page at {location.pathname + location.search}</p>
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/tickets"
            element={
              <RequireAuth>
                <CurrentLocation />
              </RequireAuth>
            }
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('RequireAuth', () => {
  it('sends logged-out visitors to the login page', () => {
    renderAt('/tickets?status=OPEN')

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.queryByText(/tickets page/i)).not.toBeInTheDocument()
  })

  it('returns to the requested page after logging in', async () => {
    vi.mocked(login).mockResolvedValue({
      accessToken: 'token',
      tokenType: 'Bearer',
      expiresIn: 3600,
      admin: { id: 1, name: 'Support Admin', email: 'admin@compwebsol.in', role: 'ADMIN', mustChangePassword: false },
    })
    const user = userEvent.setup()
    renderAt('/tickets?status=OPEN')

    await user.type(screen.getByLabelText(/email/i), 'admin@compwebsol.in')
    await user.type(screen.getByLabelText(/^password/i), 'admin123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByText('Tickets page at /tickets?status=OPEN')).toBeInTheDocument()
    expect(login).toHaveBeenCalledWith('admin@compwebsol.in', 'admin123')
  })

  it('shows the error for wrong credentials', async () => {
    vi.mocked(login).mockRejectedValue({
      response: { status: 401, data: { title: 'Unauthorized', detail: 'Invalid email or password' } },
    })
    const user = userEvent.setup()
    renderAt('/login')

    await user.type(screen.getByLabelText(/email/i), 'admin@compwebsol.in')
    await user.type(screen.getByLabelText(/^password/i), 'nope')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.')
  })

  it('explains why the user landed on the login page after expiry', () => {
    renderAt('/login?expired=1')
    expect(screen.getByText('Your session expired, please log in again.')).toBeInTheDocument()
  })
})
