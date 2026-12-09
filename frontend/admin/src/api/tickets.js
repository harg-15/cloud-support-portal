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

export async function getAttachmentBlob(ticketId, attachmentId) {
  const { data } = await client.get(`/admin/tickets/${ticketId}/attachments/${attachmentId}`, {
    responseType: 'blob',
  })
  return data
}
