import type { TicketEvent } from '../types.ts'
import { COMPLAINT_TYPES, PRIORITIES, statusLabel } from './labels.ts'

const FIELD_NAMES: Record<string, string> = {
  status: 'status',
  priority: 'priority',
  complaintType: 'type',
  subject: 'subject',
  contactNo: 'contact number',
  serverNameOrIp: 'server',
}

function value(field: string | null, raw: string | null) {
  if (raw === null || raw === '') return 'empty'
  if (field === 'status') return statusLabel(raw)
  if (field === 'priority') return PRIORITIES[raw as keyof typeof PRIORITIES]?.label ?? raw
  if (field === 'complaintType') return COMPLAINT_TYPES[raw as keyof typeof COMPLAINT_TYPES] ?? raw
  return `“${raw}”`
}

/** "changed priority from Low to High", without the person */
export function describe(event: TicketEvent) {
  switch (event.type) {
    case 'CREATED':
      return 'submitted the request'
    case 'STATUS_CHANGED':
    case 'EDITED': {
      const field = FIELD_NAMES[event.field ?? ''] ?? event.field
      return `changed ${field} from ${value(event.field, event.oldValue)} to ${value(event.field, event.newValue)}`
    }
    case 'NOTE_ADDED':
      return 'added an internal note'
    case 'REPLY_SENT':
      return 'replied to the customer'
    case 'DELETED':
      return 'deleted the ticket'
  }
}
