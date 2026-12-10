export type Priority = 'LOW' | 'MEDIUM' | 'HIGH'
export type ComplaintType = 'COMPLAINT' | 'PURCHASE_ORDER' | 'REQUIREMENT'

export interface RequestForm {
  customerName: string
  email: string
  ccEmails: string[]
  contactNo: string
  organizationName: string
  cloudUsername: string
  serverNameOrIp: string
  complaintType: ComplaintType | ''
  priority: Priority | ''
  subject: string
  message: string
}

export type FieldName = keyof RequestForm
export type FieldErrors = Partial<Record<FieldName, string>>

/** The JSON part of POST /api/tickets */
export interface TicketPayload {
  customerName: string
  email: string
  ccEmails?: string
  contactNo: string
  organizationName: string
  cloudUsername: string
  serverNameOrIp: string
  complaintType: string
  priority: string
  subject: string
  message: string
}

export interface CreatedTicket {
  ticketNo: string
  status: string
  attachmentCount: number
  createdAt: string
}

export interface ApiProblem {
  status: number
  title: string
  detail: string
  fieldErrors: Record<string, string>
}

export interface Option<T extends string> {
  value: T
  label: string
}
