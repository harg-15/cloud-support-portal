import { useCallback, useEffect, useMemo, useState } from 'react'
import { login as requestLogin } from '../api/auth.js'
import { onSessionExpired } from '../api/client.js'
import { AuthContext } from './AuthContext.js'
import { clearSession, loadSession, saveSession } from './session.js'

export default function AuthProvider({ children }) {
  // endedBy tells RequireAuth whether to say "your session expired" on the login page
  const [state, setState] = useState(() => ({ session: loadSession(), endedBy: null }))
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

  const login = useCallback(async (email, password) => {
    const response = await requestLogin(email, password)
    setState({ session: saveSession(response), endedBy: null })
  }, [])

  const logout = useCallback(() => {
    clearSession()
    setState({ session: null, endedBy: 'logout' })
  }, [])

  const value = useMemo(
    () => ({
      token: session?.token ?? null,
      admin: session?.admin ?? null,
      endedBy,
      login,
      logout,
    }),
    [session, endedBy, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
