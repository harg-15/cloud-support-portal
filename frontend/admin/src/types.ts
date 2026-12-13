export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH'
export type ComplaintType = 'COMPLAINT' | 'PURCHASE_ORDER' | 'REQUIREMENT'
export type CommentType = 'INTERNAL_NOTE' | 'CUSTOMER_REPLY'

/** ADMIN also manages the team; AGENT works on tickets only */
export type Role = 'ADMIN' | 'AGENT'

export interface Admin {
  id: number
  name: string
  email: string
  role: Role
  /** A temporary password from an admin: the person picks their own before anything else */
  mustChangePassword: boolean
}

export interface TeamMember extends Admin {
  active: boolean
  lastLoginAt: string | null
  createdAt: string
}

/** Shown once to the admin who created the account or reset the password */
export interface TemporaryPassword {
  member: TeamMember
  temporaryPassword: string
}

export interface MemberEdit {
  name: string
  role: Role
  active: boolean
}

export interface Session {
  token: string
  admin: Admin
  expiresAt: number
}

export interface LoginResponse {
  accessToken: string
  tokenType?: string
  expiresIn: number
  admin: Admin
}

export interface Attachment {
  id: number
  originalFileName: string
  contentType: string
  sizeBytes: number
}

export interface TicketListItem {
  id: number
  ticketNo: string
  customerName: string
  email: string
  subject: string
  priority: Priority
  status: TicketStatus
  attachmentCount: number
  createdAt: string
}

export interface Ticket {
  id: number
  ticketNo: string
  customerName: string
  email: string
  ccEmails: string | null
  contactNo: string
  organizationName: string
  cloudUsername: string
  serverNameOrIp: string
  complaintType: ComplaintType
  priority: Priority
  subject: string
  message: string
  status: TicketStatus
  createdAt: string
  updatedAt: string
  attachments: Attachment[]
  allowedNextStatuses: TicketStatus[]
}

export interface TicketEdit {
  priority: Priority
  complaintType: ComplaintType
  subject: string
  contactNo: string
  serverNameOrIp: string
}

export interface TicketComment {
  id: number
  type: CommentType
  body: string
  authorName: string
  createdAt: string
}

export type TicketEventType = 'CREATED' | 'STATUS_CHANGED' | 'EDITED' | 'NOTE_ADDED' | 'REPLY_SENT' | 'DELETED'

/** One line of a ticket's history */
export interface TicketEvent {
  id: number
  type: TicketEventType
  /** null when the customer did it */
  actorName: string | null
  /** For STATUS_CHANGED and EDITED: which field, before and after. Enum fields hold names like HIGH. */
  field: string | null
  oldValue: string | null
  newValue: string | null
  createdAt: string
}

export interface Page<T> {
  content: T[]
  page: { size: number; number: number; totalElements: number; totalPages: number }
}

export interface DashboardSummary {
  total: number
  open: number
  inProgress: number
  resolved: number
  closed: number
}

export interface ApiProblem {
  status: number
  title: string
  detail: string
  fieldErrors: Record<string, string>
}

export interface TicketQuery {
  page: number
  size: number
  search: string
  status: TicketStatus | ''
  priority: Priority | ''
  sort: string
}
