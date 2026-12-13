import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext.ts'

export const ACCOUNT_PATH = '/account'

export default function RequireAuth({ children }: { children: ReactNode }) {
  const { token, admin, endedBy } = useAuth()
  const location = useLocation()

  if (token) {
    // With a temporary password the API refuses everything else anyway
    if (admin?.mustChangePassword && location.pathname !== ACCOUNT_PATH) {
      return <Navigate to={ACCOUNT_PATH} replace state={{ from: location.pathname + location.search }} />
    }
    return children
  }

  if (endedBy === 'logout') return <Navigate to="/login" replace />
  return (
    <Navigate
      to={endedBy === 'expiry' ? '/login?expired=1' : '/login'}
      replace
      state={{ from: location.pathname + location.search }}
    />
  )
}

/** Pages only admins use. Agents don't see the link; this covers a typed or shared URL. */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { admin } = useAuth()
  return admin?.role === 'ADMIN' ? children : <Navigate to="/dashboard" replace />
}
