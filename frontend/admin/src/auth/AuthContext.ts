import { createContext, useContext } from 'react'
import type { Admin } from '../types.ts'

export interface Auth {
  token: string | null
  admin: Admin | null
  /** Why the last session ended, so the login page can say "your session expired" */
  endedBy: 'expiry' | 'logout' | null
  login: (email: string, password: string) => Promise<void>
  logout: () => void
}

export const AuthContext = createContext<Auth | null>(null)

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth must be used inside <AuthProvider>')
  return auth
}
