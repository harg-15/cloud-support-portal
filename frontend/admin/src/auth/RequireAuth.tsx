import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext.ts'

export default function RequireAuth({ children }: { children: ReactNode }) {
  const { token, endedBy } = useAuth()
  const location = useLocation()

  if (token) return children

  if (endedBy === 'logout') return <Navigate to="/login" replace />
  return (
    <Navigate
      to={endedBy === 'expiry' ? '/login?expired=1' : '/login'}
      replace
      state={{ from: location.pathname + location.search }}
    />
  )
}
