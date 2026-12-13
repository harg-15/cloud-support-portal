import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { login as requestLogin } from '../api/auth.ts'
import { onSessionExpired } from '../api/client.ts'
import { AuthContext, type Auth } from './AuthContext.ts'
import type { LoginResponse, Session } from '../types.ts'
import { clearSession, loadSession, renameInSession, saveSession } from './session.ts'

export default function AuthProvider({ children }: { children: ReactNode }) {
  // endedBy tells RequireAuth whether to say "your session expired" on the login page
  const [state, setState] = useState<{ session: Session | null; endedBy: Auth['endedBy'] }>(() => ({
    session: loadSession(),
    endedBy: null,
  }))
  const { session, endedBy } = state

  const expire = useCallback(() => {
    clearSession()
    setState((current) => (current.session ? { session: null, endedBy: 'expiry' } : current))
  }, [])

  // The API rejected the token
  useEffect(() => {
    onSessionExpired(expire)
    return () => onSessionExpired(() => {})
  }, [expire])

  // The token ran out while the page sat idle
  useEffect(() => {
    if (!session) return undefined
    const timer = setTimeout(expire, Math.max(0, session.expiresAt - Date.now()))
    return () => clearTimeout(timer)
  }, [session, expire])

  const login = useCallback(async (email: string, password: string) => {
    const response = await requestLogin(email, password)
    setState({ session: saveSession(response), endedBy: null })
  }, [])

  const replaceSession = useCallback((response: LoginResponse) => {
    setState({ session: saveSession(response), endedBy: null })
  }, [])

  const renameAdmin = useCallback((name: string) => {
    setState((current) =>
      current.session ? { ...current, session: renameInSession(current.session, name) } : current,
    )
  }, [])

  const logout = useCallback(() => {
    clearSession()
    setState({ session: null, endedBy: 'logout' })
  }, [])

  const value = useMemo<Auth>(
    () => ({
      token: session?.token ?? null,
      admin: session?.admin ?? null,
      endedBy,
      login,
      replaceSession,
      renameAdmin,
      logout,
    }),
    [session, endedBy, login, replaceSession, renameAdmin, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
