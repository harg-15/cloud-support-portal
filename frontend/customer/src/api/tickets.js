import client from './client.js'

export async function createTicket(ticket, files = []) {
  const form = new FormData()
  form.append('ticket', new Blob([JSON.stringify(ticket)], { type: 'application/json' }))
  files.forEach((file) => form.append('files', file))

  const { data } = await client.post('/tickets', form)
  return data
}
