import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { listComments, listTickets, updateTicketStatus } from '../api/tickets.ts'
import type { TicketStatus } from '../types.ts'
import { renderApp, resetApp } from './renderApp.tsx'

async function firstTicketWith(status: TicketStatus) {
  const { content } = await listTickets({ status, size: 1 })
  return content[0]
}

async function openTicket(status: TicketStatus) {
  const ticket = await firstTicketWith(status)
  renderApp(`/tickets/${ticket.id}`)
  await screen.findByRole('heading', { name: ticket.ticketNo })
  return ticket
}

const noteButton = () => screen.getByRole('button', { name: 'Add internal note' })
const replyButton = () => screen.getByRole('button', { name: 'Send reply to customer' })

describe('notes and replies', () => {
  beforeEach(() => resetApp())

  it('shows the notes and replies of a ticket, oldest first', async () => {
    const ticket = await openTicket('IN_PROGRESS')
    const comments = await listComments(ticket.id)

    const timeline = await screen.findByRole('list', { name: 'Notes and replies' })
    const items = within(timeline).getAllByRole('listitem')
    expect(items).toHaveLength(comments.length)
    expect(items[0]).toHaveAccessibleName(`Internal note by ${comments[0].authorName}`)
    expect(items[1]).toHaveAccessibleName(`Reply to customer by ${comments[1].authorName}`)
  })

  it('adds an internal note without asking', async () => {
    const user = userEvent.setup()
    const ticket = await openTicket('OPEN')
    expect(await screen.findByText('No notes or replies yet.')).toBeInTheDocument()

    await user.type(screen.getByRole('textbox', { name: 'Note or reply' }), 'Customer called, waiting for logs.')
    await user.click(noteButton())

    expect(await screen.findByText('Internal note added.')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const item = within(screen.getByRole('list', { name: 'Notes and replies' })).getByRole('listitem')
    expect(item).toHaveAccessibleName('Internal note by Support Admin')
    expect(item).toHaveTextContent('Customer called, waiting for logs.')
    expect(screen.getByRole('textbox', { name: 'Note or reply' })).toHaveValue('')
    expect(await listComments(ticket.id)).toHaveLength(1)
  })

  it('asks before sending a reply and sends nothing when cancelled', async () => {
    const user = userEvent.setup()
    const ticket = await openTicket('OPEN')

    await user.type(screen.getByRole('textbox', { name: 'Note or reply' }), 'We are looking into it.')
    await user.click(replyButton())
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent(`It will be emailed to ${ticket.email}`)
    expect(dialog).toHaveTextContent('We are looking into it.')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    // The page stays hidden from screen readers until the dialog has faded out
    expect(await screen.findByRole('textbox', { name: 'Note or reply' })).toHaveValue('We are looking into it.')
    expect(await listComments(ticket.id)).toHaveLength(0)
  })

  it('sends a reply after confirmation', async () => {
    const user = userEvent.setup()
    const ticket = await openTicket('OPEN')

    await user.type(screen.getByRole('textbox', { name: 'Note or reply' }), 'We restarted the server.')
    await user.click(replyButton())
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Send reply' }))

    expect(await screen.findByText(`Reply sent to ${ticket.email}.`)).toBeInTheDocument()
    const item = within(await screen.findByRole('list', { name: 'Notes and replies' })).getByRole('listitem')
    expect(item).toHaveAccessibleName('Reply to customer by Support Admin')
    const [saved] = await listComments(ticket.id)
    expect(saved).toMatchObject({ type: 'CUSTOMER_REPLY', body: 'We restarted the server.' })
  })

  it('keeps both buttons off until something is written', async () => {
    const user = userEvent.setup()
    await openTicket('OPEN')

    expect(noteButton()).toBeDisabled()
    expect(replyButton()).toBeDisabled()
    await user.type(screen.getByRole('textbox', { name: 'Note or reply' }), '   ')
    expect(noteButton()).toBeDisabled()
    expect(replyButton()).toBeDisabled()
  })

  it('shows the history of a closed ticket but no way to add to it', async () => {
    const ticket = await openTicket('CLOSED')

    expect(await screen.findByRole('list', { name: 'Notes and replies' })).toBeInTheDocument()
    expect(screen.getByText('This ticket is closed, so no more notes or replies can be added.')).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Note or reply' })).not.toBeInTheDocument()
    expect((await listComments(ticket.id)).length).toBeGreaterThan(0)
  })

  it('explains a 409 when the ticket was closed in the meantime', async () => {
    const user = userEvent.setup()
    const ticket = await openTicket('OPEN')

    // Another admin closes the ticket while this page is open
    await updateTicketStatus(ticket.id, 'CLOSED')

    await user.type(screen.getByRole('textbox', { name: 'Note or reply' }), 'Too late')
    await user.click(noteButton())

    expect(
      await screen.findByText(`Ticket ${ticket.ticketNo} is closed; notes and replies can't be added`),
    ).toBeInTheDocument()
    expect(
      await screen.findByText('This ticket is closed, so no more notes or replies can be added.'),
    ).toBeInTheDocument()
    expect(await listComments(ticket.id)).toHaveLength(0)
  })
})
