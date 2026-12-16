// sessionStorage can throw (blocked cookies, some private modes). The chat still works without it;
// it just doesn't remember the conversation between pages.
export const tabStorage = {
  get(key: string): string | null {
    try {
      return sessionStorage.getItem(key)
    } catch {
      return null
    }
  },
  set(key: string, value: string) {
    try {
      sessionStorage.setItem(key, value)
    } catch {
      // not saved
    }
  },
  remove(key: string) {
    try {
      sessionStorage.removeItem(key)
    } catch {
      // nothing to remove
    }
  },
}
