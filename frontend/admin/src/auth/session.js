// sessionStorage: survives a page refresh, but closing the tab logs the admin out
const STORAGE_KEY = 'support-admin.session'

export function loadSession() {
  try {
    const session = JSON.parse(sessionStorage.getItem(STORAGE_KEY))
    if (session?.token && session.expiresAt > Date.now()) return session
  } catch {
    // corrupt value, fall through and clear it
  }
  sessionStorage.removeItem(STORAGE_KEY)
  return null
}

export function saveSession({ accessToken, expiresIn, admin }) {
  const session = { token: accessToken, admin, expiresAt: Date.now() + expiresIn * 1000 }
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session))
  return session
}

export function clearSession() {
  sessionStorage.removeItem(STORAGE_KEY)
}
