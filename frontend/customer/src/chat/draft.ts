import type { ComplaintType, Priority } from '../types.ts'
import { tabStorage } from './storage.ts'

/** What the assistant prepared for the request form. The customer adds their own details. */
export interface RequestDraft {
  subject: string
  description: string
  complaintType: ComplaintType
  priority: Priority
}

const KEY = 'compweb.chat.draft'
const EVENT = 'compweb:request-draft'

/**
 * Hands a draft to the request form: straight away when the form is on this page, or through
 * sessionStorage when the customer is on the status page and has to go to the form first.
 */
export function sendDraftToForm(draft: RequestDraft) {
  tabStorage.set(KEY, JSON.stringify(draft))
  if (window.location.pathname.replace(/\/+$/, '') === '/status') {
    window.location.assign('/')
  } else {
    window.dispatchEvent(new Event(EVENT))
  }
}

/** Calls back with each draft meant for the form, including one waiting from another page. */
export function onDraft(callback: (draft: RequestDraft) => void): () => void {
  const take = () => {
    const stored = tabStorage.get(KEY)
    if (!stored) return
    tabStorage.remove(KEY)
    try {
      callback(JSON.parse(stored) as RequestDraft)
    } catch {
      // a broken value is dropped
    }
  }
  take()
  window.addEventListener(EVENT, take)
  return () => window.removeEventListener(EVENT, take)
}
