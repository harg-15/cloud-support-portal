import type {
  CommentType,
  DashboardSummary,
  Page,
  Ticket,
  TicketComment,
  TicketEvent,
  TicketEdit,
  TicketListItem,
  TicketStatus,
} from '../types.ts'
import client from './client.ts'

export async function getDashboardSummary() {
  const { data } = await client.get<DashboardSummary>('/admin/dashboard/summary')
  return data
}

export interface ListParams {
  page?: number
  size?: number
  search?: string
  status?: string
  priority?: string
  sort?: string
}

export async function listTickets(params: ListParams = {}) {
  const cleaned = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  )
  const { data } = await client.get<Page<TicketListItem>>('/admin/tickets', { params: cleaned })
  return data
}

export async function getTicket(id: number | string) {
  const { data } = await client.get<Ticket>(`/admin/tickets/${id}`)
  return data
}

export async function updateTicketStatus(id: number, status: TicketStatus) {
  const { data } = await client.patch<Ticket>(`/admin/tickets/${id}/status`, { status })
  return data
}

// Sends every editable field; the server replaces them all (PUT). Status has its own endpoint.
export async function updateTicket(id: number, fields: TicketEdit) {
  const { data } = await client.put<Ticket>(`/admin/tickets/${id}`, fields)
  return data
}

// Soft delete on the server: the ticket disappears from the app but stays in the database.
export async function deleteTicket(id: number) {
  await client.delete(`/admin/tickets/${id}`)
}

export async function getAttachmentBlob(ticketId: number, attachmentId: number | string) {
  const { data } = await client.get<Blob>(`/admin/tickets/${ticketId}/attachments/${attachmentId}`, {
    responseType: 'blob',
  })
  return data
}

// Internal notes and customer replies, oldest first
export async function listComments(ticketId: number) {
  const { data } = await client.get<TicketComment[]>(`/admin/tickets/${ticketId}/comments`)
  return data
}

// The server takes the author from the token
export async function addComment(ticketId: number, comment: { type: CommentType; body: string }) {
  const { data } = await client.post<TicketComment>(`/admin/tickets/${ticketId}/comments`, comment)
  return data
}

/** Everything that happened to a ticket, oldest first */
export async function getHistory(ticketId: number) {
  const { data } = await client.get<TicketEvent[]>(`/admin/tickets/${ticketId}/history`)
  return data
}
