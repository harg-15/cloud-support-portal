import { createContext, useContext } from 'react'
import type { Admin, LoginResponse } from '../types.ts'

export interface Auth {
  token: string | null
  admin: Admin | null
  /** Why the last session ended, so the login page can say "your session expired" */
  endedBy: 'expiry' | 'logout' | null
  login: (email: string, password: string) => Promise<void>
  /** After a password change the API hands out a new token; the old one no longer works */
  replaceSession: (response: LoginResponse) => void
  /** Keeps the name in the sidebar in step after it's changed on the account page */
  renameAdmin: (name: string) => void
  logout: () => void
}

export const AuthContext = createContext<Auth | null>(null)

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth must be used inside <AuthProvider>')
  return auth
}
