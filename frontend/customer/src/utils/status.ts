import type { TicketStatus } from '../types.ts'

export const TICKET_NO = /^CW-\d{8}-\d{4,}$/

/** What each status means to a customer: on the status page and in the assistant's status card */
export const MEANING: Record<TicketStatus, { label: string; text: string }> = {
  OPEN: { label: 'Open', text: "We've received your request. Someone from the support team will pick it up soon." },
  IN_PROGRESS: { label: 'In progress', text: 'Someone on the support team is working on it.' },
  RESOLVED: {
    label: 'Resolved',
    text: "We believe it's fixed. If it isn't, reply to our last email and we'll pick it up again.",
  },
  CLOSED: { label: 'Closed', text: 'This request is closed. For anything new, send a new request.' },
}
