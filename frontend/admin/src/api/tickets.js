import client from './client.js'

export async function getDashboardSummary() {
  const { data } = await client.get('/admin/dashboard/summary')
  return data
}

export async function listTickets({ page, size, search, status, priority, sort } = {}) {
  const params = { page, size, search, status, priority, sort }
  for (const key of Object.keys(params)) {
    if (params[key] === undefined || params[key] === null || params[key] === '') delete params[key]
  }
  const { data } = await client.get('/admin/tickets', { params })
  return data
}

export async function getTicket(id) {
  const { data } = await client.get(`/admin/tickets/${id}`)
  return data
}

export async function updateTicketStatus(id, status) {
  const { data } = await client.patch(`/admin/tickets/${id}/status`, { status })
  return data
}

// Sends every editable field; the server replaces them all (PUT). Status has its own endpoint.
export async function updateTicket(id, fields) {
  const { data } = await client.put(`/admin/tickets/${id}`, fields)
  return data
}

// Soft delete on the server: the ticket disappears from the app but stays in the database.
export async function deleteTicket(id) {
  await client.delete(`/admin/tickets/${id}`)
}

export async function getAttachmentBlob(ticketId, attachmentId) {
  const { data } = await client.get(`/admin/tickets/${ticketId}/attachments/${attachmentId}`, {
    responseType: 'blob',
  })
  return data
}

// Internal notes and customer replies, oldest first
export async function listComments(ticketId) {
  const { data } = await client.get(`/admin/tickets/${ticketId}/comments`)
  return data
}

// type is INTERNAL_NOTE or CUSTOMER_REPLY. The server takes the author from the token.
export async function addComment(ticketId, { type, body }) {
  const { data } = await client.post(`/admin/tickets/${ticketId}/comments`, { type, body })
  return data
}
