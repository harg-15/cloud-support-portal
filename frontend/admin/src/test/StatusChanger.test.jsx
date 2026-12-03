import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import StatusChanger from '../components/StatusChanger.jsx'

vi.mock('../api/tickets.js', () => ({ updateTicketStatus: vi.fn() }))

describe('StatusChanger', () => {
  it('offers only the allowed next statuses', async () => {
    const user = userEvent.setup()
    render(
      <StatusChanger
        ticket={{ id: 1, status: 'OPEN', allowedNextStatuses: ['IN_PROGRESS', 'CLOSED'] }}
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
        ticket={{ id: 1, status: 'CLOSED', allowedNextStatuses: [] }}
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
        ticket={{ id: 1, status: 'IN_PROGRESS', allowedNextStatuses: ['RESOLVED'] }}
        onChanged={() => {}}
        onError={() => {}}
      />,
    )
    expect(screen.getByRole('button', { name: 'Update' })).toBeDisabled()
  })
})
