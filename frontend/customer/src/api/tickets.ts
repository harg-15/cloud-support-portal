import type { CreatedTicket, TicketPayload } from '../types.ts'
import client from './client.ts'

export async function createTicket(ticket: TicketPayload, files: File[] = []): Promise<CreatedTicket> {
  const form = new FormData()
  form.append('ticket', new Blob([JSON.stringify(ticket)], { type: 'application/json' }))
  files.forEach((file) => form.append('files', file))

  const { data } = await client.post<CreatedTicket>('/tickets', form)
  return data
}
