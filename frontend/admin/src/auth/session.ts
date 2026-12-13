import type { LoginResponse, Session } from '../types.ts'

// sessionStorage: survives a page refresh, but closing the tab logs the admin out
const STORAGE_KEY = 'support-admin.session'

export function loadSession(): Session | null {
  try {
    const session = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as Session | null
    // Sessions saved before roles existed have no role: log in again rather than guess one
    if (session?.token && session.expiresAt > Date.now() && session.admin?.role) return session
  } catch {
    // corrupt value, fall through and clear it
  }
  sessionStorage.removeItem(STORAGE_KEY)
  return null
}

export function saveSession({ accessToken, expiresIn, admin }: LoginResponse): Session {
  const session = { token: accessToken, admin, expiresAt: Date.now() + expiresIn * 1000 }
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session))
  return session
}

/** The same session with a new name, after the person renames themselves */
export function renameInSession(session: Session, name: string): Session {
  const renamed = { ...session, admin: { ...session.admin, name } }
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(renamed))
  return renamed
}

export function clearSession() {
  sessionStorage.removeItem(STORAGE_KEY)
}
