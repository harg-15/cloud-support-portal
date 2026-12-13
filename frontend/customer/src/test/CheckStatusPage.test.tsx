import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { lookUpStatus } from '../api/tickets.ts'
import CheckStatusPage from '../pages/CheckStatusPage.tsx'
import type { TicketStatusView } from '../types.ts'
import { axeViolations, renderWithTheme } from './render.tsx'

vi.mock('../api/tickets.ts', () => ({ lookUpStatus: vi.fn() }))

const TICKET: TicketStatusView = {
  ticketNo: 'CW-20261213-0007',
  subject: 'Server slow since this morning',
  status: 'IN_PROGRESS',
  createdAt: '2026-12-13T04:30:00Z',
  lastUpdatedAt: '2026-12-13T06:10:00Z',
  replies: [{ body: 'We restarted the web server. Please check again.', sentAt: '2026-12-13T06:10:00Z' }],
}

// Thrown like Axios does: an Error carrying the response
function problem(fields: { response: unknown }) {
  return Object.assign(new Error('Request failed'), fields)
}

async function check(ticketNo: string, email: string) {
  const user = userEvent.setup()
  if (ticketNo) await user.type(screen.getByLabelText(/ticket number/i), ticketNo)
  if (email) await user.type(screen.getByLabelText(/email address/i), email)
  await user.click(screen.getByRole('button', { name: 'Check status' }))
}

describe('check a request', () => {
  beforeEach(() => {
    vi.mocked(lookUpStatus).mockReset()
  })
  afterEach(() => {
    window.history.replaceState(null, '', '/')
  })

  it('shows the status, the dates and the replies', async () => {
    vi.mocked(lookUpStatus).mockResolvedValue(TICKET)
    renderWithTheme(<CheckStatusPage />)

    await check(' cw-20261213-0007 ', 'rahul@customer.com')

    expect(lookUpStatus).toHaveBeenCalledWith('CW-20261213-0007', 'rahul@customer.com')
    const result = await screen.findByRole('region', { name: 'Server slow since this morning' })
    expect(within(result).getByText('Someone on the support team is working on it.')).toBeInTheDocument()
    expect(within(result).getByRole('listitem', { current: 'step' })).toHaveTextContent('In progress')
    expect(within(result).getByText('We restarted the web server. Please check again.')).toBeInTheDocument()
    expect(within(result).getByText('Last updated')).toBeInTheDocument()
    expect(await axeViolations(result)).toEqual([])
  })

  it('says when there are no replies yet', async () => {
    vi.mocked(lookUpStatus).mockResolvedValue({ ...TICKET, status: 'OPEN', replies: [] })
    renderWithTheme(<CheckStatusPage />)

    await check('CW-20261213-0007', 'rahul@customer.com')

    expect(await screen.findByText(/No replies yet/)).toBeInTheDocument()
  })

  it('checks both fields before asking the server', async () => {
    renderWithTheme(<CheckStatusPage />)

    await check('', '')
    expect(screen.getByText('Enter your ticket number.')).toBeInTheDocument()
    expect(screen.getByText('Enter the email address you used for the request.')).toBeInTheDocument()

    await check('12345', 'not-an-email')
    expect(screen.getByText('Ticket numbers look like CW-20261213-0001.')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
    expect(lookUpStatus).not.toHaveBeenCalled()
  })

  it("says plainly when nothing matches, without saying which part was wrong", async () => {
    vi.mocked(lookUpStatus).mockImplementation(() => Promise.reject(problem({
      response: {
        status: 404,
        data: { title: 'Not Found', detail: "We couldn't find a request with that ticket number and email address. Check both against your confirmation email." },
      },
    })))
    renderWithTheme(<CheckStatusPage />)

    await check('CW-20261213-0007', 'someone@else.com')

    expect(await screen.findByText('No request found')).toBeInTheDocument()
    expect(screen.getByText(/Check both against your confirmation email\./)).toBeInTheDocument()
  })

  it('asks people to wait when they check too often', async () => {
    vi.mocked(lookUpStatus).mockImplementation(() => Promise.reject(problem({
      response: { status: 429, data: { title: 'Too many requests', detail: "You've checked several times in a short time. Please wait about 5 minutes and try again." } },
    })))
    renderWithTheme(<CheckStatusPage />)

    await check('CW-20261213-0007', 'rahul@customer.com')

    expect(await screen.findByText(/Please wait about 5 minutes/)).toBeInTheDocument()
  })

  it('fills in the ticket number from the link in the confirmation', () => {
    window.history.replaceState(null, '', '/status?ticket=CW-20261213-0007')
    renderWithTheme(<CheckStatusPage />)

    expect(screen.getByLabelText(/ticket number/i)).toHaveValue('CW-20261213-0007')
  })
})
