import type { CreatedTicket, TicketPayload, TicketStatusView } from '../types.ts'
import client from './client.ts'

export async function createTicket(ticket: TicketPayload, files: File[] = []): Promise<CreatedTicket> {
  const form = new FormData()
  form.append('ticket', new Blob([JSON.stringify(ticket)], { type: 'application/json' }))
  files.forEach((file) => form.append('files', file))

  const { data } = await client.post<CreatedTicket>('/tickets', form)
  return data
}

// A POST, so the email address stays out of URLs and server logs
export async function lookUpStatus(ticketNo: string, email: string): Promise<TicketStatusView> {
  const { data } = await client.post<TicketStatusView>('/tickets/status', { ticketNo, email })
  return data
}
