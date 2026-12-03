export const STATUSES = {
  OPEN: { label: 'Open', color: 'info' },
  IN_PROGRESS: { label: 'In Progress', color: 'warning' },
  RESOLVED: { label: 'Resolved', color: 'success' },
  CLOSED: { label: 'Closed', color: 'default' },
}

export const PRIORITIES = {
  LOW: { label: 'Low', color: 'default' },
  MEDIUM: { label: 'Medium', color: 'warning' },
  HIGH: { label: 'High', color: 'error' },
}

export const COMPLAINT_TYPES = {
  COMPLAINT: 'Complaint',
  PURCHASE_ORDER: 'Purchase Order',
  REQUIREMENT: 'Requirement',
}

export function statusLabel(status) {
  return STATUSES[status]?.label ?? status
}
