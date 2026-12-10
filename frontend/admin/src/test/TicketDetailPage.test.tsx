import { screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { getTicket, listTickets, updateTicketStatus } from '../api/tickets.ts'
import type { TicketStatus } from '../types.ts'
import { renderApp, resetApp } from './renderApp.tsx'

async function firstTicketWith(status: TicketStatus) {
  const { content } = await listTickets({ status, size: 1 })
  return content[0]
}

async function changeStatus(user: UserEvent, label: string) {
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

  it('edits a ticket and shows the saved values', async () => {
    const user = userEvent.setup()
    const ticket = await firstTicketWith('OPEN')
    renderApp(`/tickets/${ticket.id}`)
    await screen.findByRole('heading', { name: ticket.ticketNo })

    await user.click(screen.getByRole('button', { name: 'Edit' }))
    const dialog = screen.getByRole('dialog')
    const subject = within(dialog).getByRole('textbox', { name: /subject/i })
    await user.clear(subject)
    await user.type(subject, '  Disk full on srv-01  ')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('Ticket updated.')).toBeInTheDocument()
    expect(screen.getByText('Disk full on srv-01')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect((await getTicket(ticket.id)).subject).toBe('Disk full on srv-01')
  })

  it("shows the server's field errors and keeps the dialog open", async () => {
    const user = userEvent.setup()
    const ticket = await firstTicketWith('OPEN')
    renderApp(`/tickets/${ticket.id}`)
    await screen.findByRole('heading', { name: ticket.ticketNo })

    await user.click(screen.getByRole('button', { name: 'Edit' }))
    const dialog = screen.getByRole('dialog')
    await user.clear(within(dialog).getByRole('textbox', { name: /subject/i }))
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    expect(await within(dialog).findByText('must not be blank')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect((await getTicket(ticket.id)).subject).toBe(ticket.subject)
  })

  it('does not allow editing a closed ticket', async () => {
    const ticket = await firstTicketWith('CLOSED')
    renderApp(`/tickets/${ticket.id}`)
    await screen.findByRole('heading', { name: ticket.ticketNo })

    expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled()
  })

  it('deletes a ticket after confirmation and goes back to the list', async () => {
    const user = userEvent.setup()
    const ticket = await firstTicketWith('OPEN')
    renderApp(`/tickets/${ticket.id}`)
    await screen.findByRole('heading', { name: ticket.ticketNo })

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent(`Delete ${ticket.ticketNo}?`)
    await user.click(within(dialog).getByRole('button', { name: 'Delete ticket' }))

    expect(await screen.findByText(`Ticket ${ticket.ticketNo} deleted.`)).toBeInTheDocument()
    expect(screen.getByTestId('url')).toHaveTextContent('/tickets')
    const { content } = await listTickets({ search: ticket.ticketNo })
    expect(content).toHaveLength(0)
  })

  it('keeps the ticket when deletion is cancelled', async () => {
    const user = userEvent.setup()
    const ticket = await firstTicketWith('OPEN')
    renderApp(`/tickets/${ticket.id}`)
    await screen.findByRole('heading', { name: ticket.ticketNo })

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))

    // The dialog fades out first; the page is hidden from screen readers until then
    expect(await screen.findByRole('heading', { name: ticket.ticketNo })).toBeInTheDocument()
    expect((await getTicket(ticket.id)).ticketNo).toBe(ticket.ticketNo)
  })

  it('loads attachments for preview and download', async () => {
    const { content } = await listTickets({ size: 100 })
    const withFiles = content.find((t) => t.attachmentCount > 0)!
    renderApp(`/tickets/${withFiles.id}`)

    const buttons = await screen.findAllByRole('button', { name: /^download /i })
    expect(buttons).toHaveLength(withFiles.attachmentCount)
    expect(await screen.findAllByRole('button', { name: /^preview /i })).toHaveLength(withFiles.attachmentCount)
  })
})

describe('attachment lightbox', () => {
  beforeEach(() => resetApp())

  it('steps through the screenshots with buttons and arrow keys', async () => {
    const user = userEvent.setup()
    const { content } = await listTickets({ size: 100 })
    const ticket = await getTicket(content.find((t) => t.attachmentCount > 1)!.id)
    const [first, second] = ticket.attachments
    renderApp(`/tickets/${ticket.id}`)

    await user.click(await screen.findByRole('button', { name: `Preview ${first.originalFileName}` }))
    const dialog = await screen.findByRole('dialog', { name: first.originalFileName })
    expect(within(dialog).getByText(new RegExp(`^1 of ${ticket.attachments.length},`))).toBeInTheDocument()
    expect(await within(dialog).findByRole('img', { name: first.originalFileName })).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Next attachment' }))
    expect(await screen.findByRole('dialog', { name: second.originalFileName })).toBeInTheDocument()

    await user.keyboard('{ArrowLeft}')
    expect(await screen.findByRole('dialog', { name: first.originalFileName })).toBeInTheDocument()

    await user.keyboard('{ArrowLeft}')
    const last = ticket.attachments.at(-1)!
    expect(await screen.findByRole('dialog', { name: last.originalFileName })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Close preview' }))
    expect(await screen.findByRole('heading', { name: ticket.ticketNo })).toBeInTheDocument()
  })
})
