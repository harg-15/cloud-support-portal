import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { listTickets, updateTicketStatus } from '../api/tickets.js'
import { renderApp, resetApp } from './renderApp.jsx'

async function firstTicketWith(status) {
  const { content } = await listTickets({ status, size: 1 })
  return content[0]
}

async function changeStatus(user, label) {
  await user.click(await screen.findByRole('combobox', { name: /change status to/i }))
  await user.click(within(screen.getByRole('listbox')).getByRole('option', { name: label }))
  await user.click(screen.getByRole('button', { name: 'Update' }))
}

describe('ticket detail', () => {
  beforeEach(() => resetApp())

  it('shows the ticket and changes its status after confirmation', async () => {
    const user = userEvent.setup()
    const ticket = await firstTicketWith('OPEN')
    renderApp(`/tickets/${ticket.id}`)

    expect(await screen.findByRole('heading', { name: ticket.ticketNo })).toBeInTheDocument()
    expect(screen.getByText(ticket.customerName)).toBeInTheDocument()

    await changeStatus(user, 'In Progress')
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('Change status from Open to In Progress?')
    await user.click(within(dialog).getByRole('button', { name: 'Change status' }))

    expect(await screen.findByText('Status changed to In Progress.')).toBeInTheDocument()
    await user.click(screen.getByRole('combobox', { name: /change status to/i }))
    const options = within(screen.getByRole('listbox')).getAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['Resolved'])
  })

  it("shows the server's message when the change is rejected with 409", async () => {
    const user = userEvent.setup()
    const ticket = await firstTicketWith('OPEN')
    renderApp(`/tickets/${ticket.id}`)
    await screen.findByRole('heading', { name: ticket.ticketNo })

    // Another admin closes the ticket while this page is open
    await updateTicketStatus(ticket.id, 'CLOSED')

    await changeStatus(user, 'In Progress')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Change status' }))

    expect(await screen.findByText('Cannot change status from CLOSED to IN_PROGRESS.')).toBeInTheDocument()
    expect(await screen.findByText('This ticket is closed')).toBeInTheDocument()
  })

  it('says when a ticket does not exist', async () => {
    renderApp('/tickets/9999')
    expect(await screen.findByText('Ticket not found')).toBeInTheDocument()
  })

  it('loads attachments for preview and download', async () => {
    const { content } = await listTickets({ size: 100 })
    const withFiles = content.find((t) => t.attachmentCount > 0)
    renderApp(`/tickets/${withFiles.id}`)

    const buttons = await screen.findAllByRole('button', { name: /^download /i })
    expect(buttons).toHaveLength(withFiles.attachmentCount)
    expect(await screen.findAllByRole('button', { name: /^preview /i })).toHaveLength(withFiles.attachmentCount)
  })
})
