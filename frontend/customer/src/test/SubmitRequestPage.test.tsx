import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createTicket } from '../api/tickets.ts'
import SubmitRequestPage from '../pages/SubmitRequestPage.tsx'
import type { CreatedTicket } from '../types.ts'
import { axeViolations, renderWithTheme } from './render.tsx'

vi.mock('../api/tickets.ts', () => ({ createTicket: vi.fn() }))

const CREATED: CreatedTicket = {
  ticketNo: 'CW-20261203-0004',
  status: 'OPEN',
  attachmentCount: 0,
  createdAt: '2026-12-03T09:15:00Z',
}

function png(name: string, size = 1024) {
  return new File([new Uint8Array(size)], name, { type: 'image/png' })
}

function drop(target: Element, files: File[]) {
  const dataTransfer = { files, types: ['Files'] }
  fireEvent.dragEnter(target, { dataTransfer })
  fireEvent.dragOver(target, { dataTransfer })
  fireEvent.drop(target, { dataTransfer })
}

async function choose(user: UserEvent, label: RegExp, optionText: string) {
  await user.click(screen.getByRole('combobox', { name: label }))
  await user.click(within(screen.getByRole('listbox')).getByRole('option', { name: optionText }))
}

async function fillValidForm(user: UserEvent) {
  await user.type(screen.getByLabelText(/full name/i), 'Rahul Sharma')
  await user.type(screen.getByRole('textbox', { name: /^email/i }), 'rahul@customer.com')
  await user.type(screen.getByLabelText(/contact number/i), '+91 9876543210')
  await user.type(screen.getByLabelText(/organization/i), 'Acme Infra')
  await user.type(screen.getByLabelText(/cloud username/i), 'acme-prod')
  await user.type(screen.getByLabelText(/server name or ip/i), 'srv-cx-01')
  await choose(user, /request type/i, 'Complaint')
  await choose(user, /priority/i, 'High')
  await user.type(screen.getByLabelText(/subject/i), 'Server is slow')
  await user.type(screen.getByLabelText(/^message/i), 'CPU has been at 100% since 9 AM.')
}

const submitButton = () => screen.getByRole('button', { name: /submit request/i })

describe('SubmitRequestPage', () => {
  beforeEach(() => {
    vi.mocked(createTicket).mockReset()
  })

  it('shows required-field errors when submitted empty', async () => {
    const user = userEvent.setup()
    renderWithTheme(<SubmitRequestPage />)

    await user.click(submitButton())

    expect(screen.getByText('Name is required')).toBeInTheDocument()
    expect(screen.getByText('Email is required')).toBeInTheDocument()
    expect(screen.getByText('Select a priority')).toBeInTheDocument()
    expect(screen.getByText('Message is required')).toBeInTheDocument()
    expect(createTicket).not.toHaveBeenCalled()
  })

  it('focuses the first invalid field and announces what needs fixing', async () => {
    const user = userEvent.setup()
    renderWithTheme(<SubmitRequestPage />)

    await user.type(screen.getByLabelText(/full name/i), 'Rahul Sharma')
    await user.click(submitButton())

    expect(screen.getByRole('textbox', { name: /^email/i })).toHaveFocus()
    const live = await screen.findByText(/9 fields need attention/)
    expect(live).toHaveAttribute('aria-live', 'assertive')
    expect(live).toHaveTextContent('Email, Contact number, Organization')
    expect(live).not.toHaveTextContent('Full name')
  })

  it('validates a field when it loses focus and clears the error once fixed', async () => {
    const user = userEvent.setup()
    renderWithTheme(<SubmitRequestPage />)

    const email = screen.getByRole('textbox', { name: /^email/i })
    await user.type(email, 'rahul@')
    await user.tab()
    expect(screen.getByText('Enter a valid email address, like name@company.com')).toBeInTheDocument()
    expect(email).toHaveAttribute('aria-invalid', 'true')

    await user.type(email, 'customer.com')
    expect(screen.queryByText('Enter a valid email address, like name@company.com')).not.toBeInTheDocument()
    expect(email).toHaveAttribute('aria-invalid', 'false')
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
    renderWithTheme(<SubmitRequestPage />)

    await fillValidForm(user)
    await user.click(submitButton())

    const email = screen.getByRole('textbox', { name: /^email/i })
    expect(await screen.findByText('Must be a well-formed email address')).toBeInTheDocument()
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveAccessibleDescription('Must be a well-formed email address')
    expect(email).toHaveFocus()
  })

  it('keeps everything typed after a network error and submits on Try again', async () => {
    vi.mocked(createTicket).mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce(CREATED)
    const user = userEvent.setup()
    renderWithTheme(<SubmitRequestPage />)

    await fillValidForm(user)
    await user.upload(screen.getByTestId('file-input'), png('error.png'))
    await user.click(submitButton())

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent("We couldn't reach the server")
    expect(alert).toHaveTextContent('Everything you entered is still here.')
    await waitFor(() => expect(alert).toHaveFocus())
    expect(screen.getByLabelText(/full name/i)).toHaveValue('Rahul Sharma')
    expect(screen.getByLabelText(/^message/i)).toHaveValue('CPU has been at 100% since 9 AM.')
    expect(screen.getByRole('button', { name: 'Remove error.png' })).toBeInTheDocument()

    await user.click(within(alert).getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('Your request has been received')).toBeInTheDocument()
    expect(createTicket).toHaveBeenCalledTimes(2)
    const [payload, files] = vi.mocked(createTicket).mock.calls[1]
    expect(payload).toMatchObject({ customerName: 'Rahul Sharma', subject: 'Server is slow' })
    expect(files).toHaveLength(1)
  })

  it('offers no retry for a request the server rejected', async () => {
    vi.mocked(createTicket).mockRejectedValue({ response: { status: 413, data: '<html>' } })
    const user = userEvent.setup()
    renderWithTheme(<SubmitRequestPage />)

    await fillValidForm(user)
    await user.click(submitButton())

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('The attachments are too large. The combined limit is 10 MB.')
    expect(within(alert).queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })

  it('asks the customer to wait when they have sent too many requests, keeping what they typed', async () => {
    vi.mocked(createTicket).mockRejectedValue({
      response: {
        status: 429,
        data: {
          title: 'Too many requests',
          detail: "You've sent several requests in a short time. Please wait about 8 minutes before sending another one.",
        },
      },
    })
    const user = userEvent.setup()
    renderWithTheme(<SubmitRequestPage />)

    await fillValidForm(user)
    await user.click(submitButton())

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Please wait a little before sending again')
    expect(alert).toHaveTextContent('Please wait about 8 minutes before sending another one. Everything you entered is still here.')
    expect(within(alert).queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /full name/i })).not.toHaveValue('')
  })

  it('sends the request only once when Submit is pressed twice', async () => {
    let finish: (ticket: CreatedTicket) => void = () => {}
    vi.mocked(createTicket).mockReturnValue(new Promise((resolve) => (finish = resolve)))
    const user = userEvent.setup()
    renderWithTheme(<SubmitRequestPage />)

    await fillValidForm(user)
    const button = submitButton()
    await user.click(button)
    fireEvent.submit(button.closest('form')!)

    expect(button).toBeDisabled()
    expect(button).toHaveTextContent('Submitting…')
    expect(createTicket).toHaveBeenCalledTimes(1)

    finish(CREATED)
    expect(await screen.findByText('Your request has been received')).toBeInTheDocument()
  })

  it('shows the ticket number and a summary after a successful submission', async () => {
    vi.mocked(createTicket).mockResolvedValue(CREATED)
    const user = userEvent.setup()
    renderWithTheme(<SubmitRequestPage />)

    await fillValidForm(user)
    await user.click(submitButton())

    const heading = await screen.findByRole('heading', { name: 'Your request has been received' })
    expect(heading).toHaveFocus()
    expect(screen.getByTestId('ticket-number')).toHaveTextContent('CW-20261203-0004')
    expect(screen.getByText('rahul@customer.com')).toBeInTheDocument()

    const summary = screen.getByRole('region', { name: 'What you sent' })
    expect(within(summary).getByText('Server is slow')).toBeInTheDocument()
    expect(within(summary).getByText('Complaint')).toBeInTheDocument()
    expect(within(summary).getByText('High')).toBeInTheDocument()
    expect(within(summary).getByText('srv-cx-01')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'What happens next' })).toBeInTheDocument()

    const [payload, files] = vi.mocked(createTicket).mock.calls[0]
    expect(payload).toMatchObject({ customerName: 'Rahul Sharma', priority: 'HIGH' })
    expect(payload).not.toHaveProperty('ccEmails')
    expect(files).toEqual([])
  })

  it('copies the ticket number and says so', async () => {
    vi.mocked(createTicket).mockResolvedValue(CREATED)
    const user = userEvent.setup()
    renderWithTheme(<SubmitRequestPage />)

    await fillValidForm(user)
    await user.click(submitButton())
    await user.click(await screen.findByRole('button', { name: 'Copy number' }))

    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Ticket number copied')
    await expect(navigator.clipboard.readText()).resolves.toBe('CW-20261203-0004')
  })

  it('starts a fresh form from "Submit another request"', async () => {
    vi.mocked(createTicket).mockResolvedValue(CREATED)
    const user = userEvent.setup()
    renderWithTheme(<SubmitRequestPage />)

    await fillValidForm(user)
    await user.click(submitButton())
    await user.click(await screen.findByRole('button', { name: 'Submit another request' }))

    expect(screen.getByLabelText(/full name/i)).toHaveValue('')
    expect(screen.getByText(/0 of 5 files/)).toBeInTheDocument()
  })

  it('adds valid CC addresses as chips and keeps invalid ones out', async () => {
    const user = userEvent.setup()
    renderWithTheme(<SubmitRequestPage />)

    const cc = screen.getByRole('combobox', { name: /cc emails/i })
    await user.type(cc, 'ops@acme.in,')
    await user.type(cc, 'not-an-email{Enter}')

    expect(screen.getByRole('button', { name: 'ops@acme.in' })).toBeInTheDocument()
    expect(screen.getByText('not-an-email is not a valid email address')).toBeInTheDocument()
    expect(cc).toHaveValue('not-an-email')
  })

  it('sends CC addresses as one comma-separated field', async () => {
    vi.mocked(createTicket).mockResolvedValue(CREATED)
    const user = userEvent.setup()
    renderWithTheme(<SubmitRequestPage />)

    const cc = screen.getByRole('combobox', { name: /cc emails/i })
    await user.type(cc, 'ops@acme.in, it@acme.in{Enter}')
    await fillValidForm(user)
    await user.click(submitButton())

    await screen.findByText('Your request has been received')
    expect(vi.mocked(createTicket).mock.calls[0][0].ccEmails).toBe('ops@acme.in,it@acme.in')
  })

  it('rejects non-image attachments', async () => {
    const user = userEvent.setup({ applyAccept: false })
    renderWithTheme(<SubmitRequestPage />)

    const text = new File(['hello'], 'notes.txt', { type: 'text/plain' })
    await user.upload(screen.getByTestId('file-input'), text)

    expect(screen.getByText('notes.txt is not a PNG or JPG image.')).toBeInTheDocument()
    expect(screen.getByText(/0 of 5 files/)).toBeInTheDocument()
  })

  it('accepts screenshots dropped on the drop zone', async () => {
    renderWithTheme(<SubmitRequestPage />)

    const zone = screen.getByTestId('drop-zone')
    fireEvent.dragEnter(zone, { dataTransfer: { files: [], types: ['Files'] } })
    expect(zone).toHaveAttribute('data-dragging', 'true')
    expect(within(zone).getByText('Drop to attach')).toBeInTheDocument()

    drop(zone, [png('cpu.png', 1024 * 1024), png('disk.png', 1024 * 1024)])

    expect(zone).not.toHaveAttribute('data-dragging')
    expect(screen.getByRole('button', { name: 'Remove cpu.png' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Remove disk.png' })).toBeInTheDocument()
    expect(screen.getByText('2 of 5 files · 2 MB of 10 MB')).toBeInTheDocument()
    expect(screen.getByTestId('usage-bar')).toHaveStyle({ width: '20%' })
  })

  it('explains why dropped files were refused', async () => {
    renderWithTheme(<SubmitRequestPage />)
    const zone = screen.getByTestId('drop-zone')

    drop(zone, [png('huge.png', 11 * 1024 * 1024)])
    expect(screen.getByText('huge.png would take the attachments over the 10 MB limit.')).toBeInTheDocument()

    drop(zone, ['1', '2', '3', '4', '5', '6'].map((n) => png(`shot-${n}.png`)))
    expect(screen.getByText('You can attach up to 5 images.')).toBeInTheDocument()
    expect(screen.getByText(/5 of 5 files/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Browse files' })).toBeDisabled()
  })

  it('removes an attachment', async () => {
    const user = userEvent.setup()
    renderWithTheme(<SubmitRequestPage />)

    drop(screen.getByTestId('drop-zone'), [png('cpu.png')])
    await user.click(screen.getByRole('button', { name: 'Remove cpu.png' }))

    expect(screen.queryByRole('button', { name: 'Remove cpu.png' })).not.toBeInTheDocument()
    expect(screen.getByText(/0 of 5 files/)).toBeInTheDocument()
  })

  it('tracks which sections are complete', async () => {
    const user = userEvent.setup()
    renderWithTheme(<SubmitRequestPage />)

    const progress = screen.getByRole('navigation', { name: 'Form progress' })
    expect(within(progress).getByText('0 of 3 sections complete')).toBeInTheDocument()

    await user.type(screen.getByLabelText(/cloud username/i), 'acme-prod')
    expect(within(progress).getByRole('link', { name: /cloud account/i })).toHaveTextContent('1 field to go')

    await user.type(screen.getByLabelText(/server name or ip/i), 'srv-cx-01')
    expect(within(progress).getByRole('link', { name: /cloud account/i })).toHaveTextContent('Complete')
    expect(within(progress).getByText('1 of 3 sections complete')).toBeInTheDocument()
  })

  it('has no accessibility violations on the form, with errors, or on the success page', async () => {
    vi.mocked(createTicket).mockResolvedValue(CREATED)
    const user = userEvent.setup()
    const { container } = renderWithTheme(<SubmitRequestPage />)

    expect(await axeViolations(container)).toEqual([])

    await user.click(submitButton())
    expect(await axeViolations(container)).toEqual([])

    await fillValidForm(user)
    await user.click(submitButton())
    await screen.findByText('Your request has been received')
    expect(await axeViolations(container)).toEqual([])
  })
})
