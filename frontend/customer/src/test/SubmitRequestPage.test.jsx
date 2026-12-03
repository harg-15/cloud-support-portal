import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createTicket } from '../api/tickets.js'
import SubmitRequestPage from '../pages/SubmitRequestPage.jsx'

vi.mock('../api/tickets.js', () => ({ createTicket: vi.fn() }))

async function choose(user, label, optionText) {
  await user.click(screen.getByRole('combobox', { name: label }))
  await user.click(within(screen.getByRole('listbox')).getByRole('option', { name: optionText }))
}

async function fillValidForm(user) {
  await user.type(screen.getByLabelText(/full name/i), 'Rahul Sharma')
  await user.type(screen.getByRole('textbox', { name: /^email/i }), 'rahul@customer.com')
  await user.type(screen.getByLabelText(/contact number/i), '+91 9876543210')
  await user.type(screen.getByLabelText(/organization/i), 'Acme Infra')
  await user.type(screen.getByLabelText(/cloud username/i), 'acme-prod')
  await user.type(screen.getByLabelText(/server name or ip/i), 'srv-cx-01')
  await choose(user, /request type/i, 'Complaint')
  await choose(user, /priority/i, 'High')
  await user.type(screen.getByLabelText(/subject/i), 'Server is slow')
  await user.type(screen.getByLabelText(/message/i), 'CPU has been at 100% since 9 AM.')
}

describe('SubmitRequestPage', () => {
  beforeEach(() => {
    vi.mocked(createTicket).mockReset()
  })

  it('shows required-field errors when submitted empty', async () => {
    const user = userEvent.setup()
    render(<SubmitRequestPage />)

    await user.click(screen.getByRole('button', { name: /submit request/i }))

    expect(screen.getByText('Name is required')).toBeInTheDocument()
    expect(screen.getByText('Email is required')).toBeInTheDocument()
    expect(screen.getByText('Select a priority')).toBeInTheDocument()
    expect(screen.getByText('Message is required')).toBeInTheDocument()
    expect(createTicket).not.toHaveBeenCalled()
  })

  it('shows a server field error under the matching field', async () => {
    vi.mocked(createTicket).mockRejectedValue({
      response: {
        status: 400,
        data: {
          title: 'Validation failed',
          status: 400,
          detail: 'One or more fields are invalid.',
          errors: { email: 'must be a well-formed email address' },
        },
      },
    })
    const user = userEvent.setup()
    render(<SubmitRequestPage />)

    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: /submit request/i }))

    const email = screen.getByRole('textbox', { name: /^email/i })
    expect(await screen.findByText('Must be a well-formed email address')).toBeInTheDocument()
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveAccessibleDescription('Must be a well-formed email address')
  })

  it('shows the ticket number after a successful submission', async () => {
    vi.mocked(createTicket).mockResolvedValue({
      ticketNo: 'CW-20261203-0004',
      status: 'OPEN',
      attachmentCount: 0,
      createdAt: '2026-12-03T09:15:00Z',
    })
    const user = userEvent.setup()
    render(<SubmitRequestPage />)

    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: /submit request/i }))

    expect(await screen.findByText('Your request has been received')).toBeInTheDocument()
    expect(screen.getByTestId('ticket-number')).toHaveTextContent('CW-20261203-0004')
    expect(screen.getByText('rahul@customer.com')).toBeInTheDocument()

    const [payload, files] = vi.mocked(createTicket).mock.calls[0]
    expect(payload).toMatchObject({ customerName: 'Rahul Sharma', priority: 'HIGH' })
    expect(payload).not.toHaveProperty('ccEmails')
    expect(files).toEqual([])
  })

  it('adds valid CC addresses as chips and keeps invalid ones out', async () => {
    const user = userEvent.setup()
    render(<SubmitRequestPage />)

    const cc = screen.getByRole('combobox', { name: /cc emails/i })
    await user.type(cc, 'ops@acme.in,')
    await user.type(cc, 'not-an-email{Enter}')

    expect(screen.getByRole('button', { name: 'ops@acme.in' })).toBeInTheDocument()
    expect(screen.getByText('not-an-email is not a valid email address')).toBeInTheDocument()
    expect(cc).toHaveValue('not-an-email')
  })

  it('rejects non-image attachments', async () => {
    const user = userEvent.setup({ applyAccept: false })
    render(<SubmitRequestPage />)

    const text = new File(['hello'], 'notes.txt', { type: 'text/plain' })
    await user.upload(screen.getByTestId('file-input'), text)

    expect(screen.getByText('notes.txt is not a PNG or JPG image.')).toBeInTheDocument()
    expect(screen.getByText(/0 of 5 files/)).toBeInTheDocument()
  })
})
