import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { getDashboardSummary } from '../api/tickets.js'
import { renderApp, resetApp } from './renderApp.jsx'

beforeEach(() => resetApp())

describe('support requests list', () => {
  it('reads filters from the URL', async () => {
    renderApp('/tickets?status=CLOSED')
    const { closed } = await getDashboardSummary()

    expect(
      await screen.findByText(`${closed} matching ${closed === 1 ? 'ticket' : 'tickets'}`),
    ).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('Closed')
  })

  it('writes the debounced search to the URL and can clear it', async () => {
    const user = userEvent.setup()
    renderApp('/tickets?page=2')
    await screen.findByText('60 tickets in total')

    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'zzzz')
    await waitFor(() => expect(screen.getByTestId('url')).toHaveTextContent('/tickets?search=zzzz'))
    expect(await screen.findByText('No tickets match your filters')).toBeInTheDocument()

    await user.click(screen.getAllByRole('button', { name: 'Clear filters' })[0])
    await waitFor(() => expect(screen.getByTestId('url')).toHaveTextContent(/^\/tickets$/))
    expect(screen.getByRole('searchbox', { name: 'Search' })).toHaveValue('')
  })
})

describe('dashboard', () => {
  it('shows counts that link to the filtered list', async () => {
    renderApp('/dashboard')
    const summary = await getDashboardSummary()

    const open = await screen.findByRole('link', { name: `Open: ${summary.open} tickets` })
    expect(open).toHaveAttribute('href', '/tickets?status=OPEN')
    expect(screen.getByRole('link', { name: `Total: ${summary.total} tickets` })).toHaveAttribute(
      'href',
      '/tickets',
    )
  })

  it('logs out back to the login page', async () => {
    const user = userEvent.setup()
    renderApp('/dashboard')

    await user.click((await screen.findAllByRole('button', { name: 'Logout' }))[0])

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.getByTestId('url')).toHaveTextContent(/^\/login$/)
    expect(sessionStorage.getItem('support-admin.session')).toBeNull()
  })
})

describe('list query string', () => {
  it('round-trips through the URL and drops defaults', async () => {
    const { readTicketQuery, writeTicketQuery } = await import('../utils/ticketQuery.js')
    const query = readTicketQuery(new URLSearchParams('page=3&size=50&status=OPEN&sort=customerName,asc&search=rahul'))
    expect(query).toEqual({
      page: 2,
      size: 50,
      search: 'rahul',
      status: 'OPEN',
      priority: '',
      sort: 'customerName,asc',
    })
    expect(writeTicketQuery(query)).toBe('search=rahul&status=OPEN&sort=customerName,asc&size=50&page=3')
    expect(writeTicketQuery(readTicketQuery(new URLSearchParams('')))).toBe('')
  })

  it('ignores values it does not understand', async () => {
    const { readTicketQuery } = await import('../utils/ticketQuery.js')
    expect(
      readTicketQuery(new URLSearchParams('page=-4&size=7&status=DONE&priority=URGENT&sort=password,asc')),
    ).toEqual({ page: 0, size: 20, search: '', status: '', priority: '', sort: 'createdAt,desc' })
  })
})
