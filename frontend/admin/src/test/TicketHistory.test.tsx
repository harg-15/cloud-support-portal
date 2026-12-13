import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { listTickets } from '../api/tickets.ts'
import type { TicketEvent } from '../types.ts'
import { describe as describeEvent } from '../utils/history.ts'
import { axeViolations, renderApp, resetApp } from './renderApp.tsx'

const event = (fields: Partial<TicketEvent>): TicketEvent => ({
  id: 1,
  type: 'CREATED',
  actorName: null,
  field: null,
  oldValue: null,
  newValue: null,
  createdAt: '2026-12-01T10:00:00Z',
  ...fields,
})

describe('history wording', () => {
  it('names fields and values the way the rest of the app does', () => {
    expect(describeEvent(event({ type: 'CREATED' }))).toBe('submitted the request')
    expect(describeEvent(event({ type: 'STATUS_CHANGED', field: 'status', oldValue: 'OPEN', newValue: 'IN_PROGRESS' }))).toBe(
      'changed status from Open to In Progress',
    )
    expect(describeEvent(event({ type: 'EDITED', field: 'complaintType', oldValue: 'COMPLAINT', newValue: 'PURCHASE_ORDER' }))).toBe(
      'changed type from Complaint to Purchase Order',
    )
    expect(describeEvent(event({ type: 'EDITED', field: 'subject', oldValue: 'Slow', newValue: 'Down' }))).toBe(
      'changed subject from “Slow” to “Down”',
    )
    expect(describeEvent(event({ type: 'REPLY_SENT' }))).toBe('replied to the customer')
    expect(describeEvent(event({ type: 'DELETED' }))).toBe('deleted the ticket')
  })
})

describe('history on the ticket page', () => {
  beforeEach(() => resetApp())

  it('shows who did what, newest first, and adds changes as they happen', async () => {
    const user = userEvent.setup()
    const { content } = await listTickets({ status: 'OPEN', size: 1 })
    renderApp(`/tickets/${content[0].id}`)

    const history = await screen.findByRole('region', { name: 'History' })
    expect(await within(history).findByText('submitted the request')).toBeInTheDocument()
    expect(within(history).getByText('Customer')).toBeInTheDocument()

    await user.click(await screen.findByRole('combobox', { name: /change status to/i }))
    await user.click(within(screen.getByRole('listbox')).getByRole('option', { name: 'In Progress' }))
    await user.click(screen.getByRole('button', { name: 'Update' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Change status' }))

    const latest = await within(history).findByText('changed status from Open to In Progress')
    expect(latest.closest('li')).toHaveTextContent('Support Admin changed status from Open to In Progress')
    expect(within(history).getAllByRole('listitem')[0]).toBe(latest.closest('li'))
    expect(await axeViolations(history)).toEqual([])
  })

  it('adds a note to the history once it is saved', async () => {
    const user = userEvent.setup()
    const { content } = await listTickets({ status: 'OPEN', size: 1 })
    renderApp(`/tickets/${content[0].id}`)

    const history = await screen.findByRole('region', { name: 'History' })
    await within(history).findByText('submitted the request')
    const before = within(history).queryAllByText('added an internal note').length

    await user.type(await screen.findByRole('textbox', { name: 'Note or reply' }), 'Checked the logs.')
    await user.click(screen.getByRole('button', { name: 'Add internal note' }))

    expect(await within(history).findAllByText('added an internal note')).toHaveLength(before + 1)
  })
})
