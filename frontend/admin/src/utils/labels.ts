// One muted tone per value (info / warning / success / default and
// default / warning / error) shared by the chips and the dashboard cards.
const TONES = {
  blue: { text: '#1d4ed8', dot: '#3b82f6', background: '#eff6ff', border: '#bfdbfe' },
  amber: { text: '#a16207', dot: '#f59e0b', background: '#fffbeb', border: '#fcd34d' },
  green: { text: '#15803d', dot: '#22c55e', background: '#f0fdf4', border: '#bbf7d0' },
  grey: { text: '#4b5563', dot: '#9ca3af', background: '#f3f4f6', border: '#d1d5db' },
  red: { text: '#b91c1c', dot: '#ef4444', background: '#fef2f2', border: '#fca5a5' },
}

export const STATUSES = {
  OPEN: { label: 'Open', tone: TONES.blue },
  IN_PROGRESS: { label: 'In Progress', tone: TONES.amber },
  RESOLVED: { label: 'Resolved', tone: TONES.green },
  CLOSED: { label: 'Closed', tone: TONES.grey },
}

export const PRIORITIES = {
  LOW: { label: 'Low', tone: TONES.grey },
  MEDIUM: { label: 'Medium', tone: TONES.amber },
  HIGH: { label: 'High', tone: TONES.red },
}

export const TOTAL_TONE = { text: '#491e72', dot: '#7c4dae', background: '#f4eefa', border: '#d8c6ec' }

export const COMPLAINT_TYPES = {
  COMPLAINT: 'Complaint',
  PURCHASE_ORDER: 'Purchase Order',
  REQUIREMENT: 'Requirement',
}

export function statusLabel(status) {
  return STATUSES[status]?.label ?? status
}

export const COMMENT_TYPES = {
  INTERNAL_NOTE: { label: 'Internal note', tone: TONES.amber },
  CUSTOMER_REPLY: { label: 'Reply to customer', tone: TONES.blue },
}
