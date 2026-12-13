import { useEffect, useState } from 'react'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import client from '../api/client.ts'
import mockAdapter from '../api/mock.ts'
import AuthProvider from '../auth/AuthProvider.tsx'
import RequireAuth from '../auth/RequireAuth.tsx'
import LoginPage from '../pages/LoginPage.tsx'

function Dashboard() {
  const [state, setState] = useState('loading')
  useEffect(() => {
    client.get('/admin/dashboard/summary').then(
      () => setState('loaded'),
      () => setState('failed'),
    )
  }, [])
  return <p>Dashboard {state}</p>
}

describe('expired session', () => {
  const originalAdapter = client.defaults.adapter
  beforeAll(() => {
    client.defaults.adapter = mockAdapter
  })
  afterAll(() => {
    client.defaults.adapter = originalAdapter
  })

  it('redirects to the login page when the API rejects the token', async () => {
    // Looks valid to the browser, but the server considers it expired
    sessionStorage.setItem(
      'support-admin.session',
      JSON.stringify({
        token: `mock.${Date.now() - 1000}`,
        admin: { id: 1, name: 'Support Admin', email: 'admin@compwebsol.in', role: 'ADMIN', mustChangePassword: false },
        expiresAt: Date.now() + 60_000,
      }),
    )

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/dashboard"
              element={
                <RequireAuth>
                  <Dashboard />
                </RequireAuth>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )

    expect(await screen.findByText('Your session expired, please log in again.')).toBeInTheDocument()
    expect(sessionStorage.getItem('support-admin.session')).toBeNull()
  })
})
