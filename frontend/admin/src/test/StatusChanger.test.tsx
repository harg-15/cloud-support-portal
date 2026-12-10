import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Ticket } from '../types.ts'
import StatusChanger from '../components/StatusChanger.tsx'

vi.mock('../api/tickets.ts', () => ({ updateTicketStatus: vi.fn() }))

function makeTicket(overrides: Partial<Ticket>): Ticket {
  return {
    id: 1,
    ticketNo: 'CW-20261203-0001',
    customerName: 'Rahul Sharma',
    email: 'rahul@customer.com',
    ccEmails: null,
    contactNo: '+91 9876543210',
    organizationName: 'Acme Infra',
    cloudUsername: 'acme-prod',
    serverNameOrIp: 'srv-cx-01',
    complaintType: 'COMPLAINT',
    priority: 'HIGH',
    subject: 'Server is slow',
    message: 'CPU at 100%.',
    status: 'OPEN',
    createdAt: '2026-12-03T09:15:00Z',
    updatedAt: '2026-12-03T09:15:00Z',
    attachments: [],
    allowedNextStatuses: [],
    ...overrides,
  }
}

describe('StatusChanger', () => {
  it('offers only the allowed next statuses', async () => {
    const user = userEvent.setup()
    render(
      <StatusChanger
        ticket={makeTicket({ status: 'OPEN', allowedNextStatuses: ['IN_PROGRESS', 'CLOSED'] })}
        onChanged={() => {}}
        onError={() => {}}
      />,
    )

    await user.click(screen.getByRole('combobox', { name: /change status to/i }))
    const options = within(screen.getByRole('listbox')).getAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['In Progress', 'Closed'])
  })

  it('says the ticket is closed when nothing is allowed', () => {
    render(
      <StatusChanger
        ticket={makeTicket({ status: 'CLOSED', allowedNextStatuses: [] })}
        onChanged={() => {}}
        onError={() => {}}
      />,
    )
    expect(screen.getByText('This ticket is closed')).toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it('keeps Update disabled until a status is picked', () => {
    render(
      <StatusChanger
        ticket={makeTicket({ status: 'IN_PROGRESS', allowedNextStatuses: ['RESOLVED'] })}
        onChanged={() => {}}
        onError={() => {}}
      />,
    )
    expect(screen.getByRole('button', { name: 'Update' })).toBeDisabled()
  })
})
