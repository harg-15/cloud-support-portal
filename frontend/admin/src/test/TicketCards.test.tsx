import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { listTickets } from '../api/tickets.ts'
import { matchViewport, renderApp, resetApp } from './renderApp.tsx'

describe('ticket list on a phone', () => {
  beforeEach(() => {
    resetApp()
    matchViewport(390)
  })

  it('shows cards instead of the table', async () => {
    renderApp('/tickets')

    const list = await screen.findByRole('list', { name: 'Support requests' })
    expect(screen.queryByRole('grid')).not.toBeInTheDocument()

    const { content } = await listTickets({ size: 20, sort: 'createdAt,desc' })
    const cards = within(list).getAllByRole('link')
    expect(cards).toHaveLength(20)
    expect(cards[0]).toHaveTextContent(content[0].ticketNo)
    expect(cards[0]).toHaveTextContent(content[0].subject)
    expect(cards[0]).toHaveAttribute('href', `/tickets/${content[0].id}`)
    expect(within(cards[0]).getByText(content[0].customerName)).toBeInTheDocument()
  })

  it('pages through the tickets', async () => {
    const user = userEvent.setup()
    renderApp('/tickets')

    const pages = await screen.findByRole('navigation', { name: 'Pages' })
    expect(within(pages).getByText('Page 1 of 3')).toBeInTheDocument()
    expect(within(pages).getByRole('button', { name: 'Previous' })).toBeDisabled()

    await user.click(within(pages).getByRole('button', { name: 'Next' }))
    expect(await within(pages).findByText('Page 2 of 3')).toBeInTheDocument()
    expect(screen.getByTestId('url')).toHaveTextContent('/tickets?page=2')
  })

  it('sorts from the Sort by menu', async () => {
    const user = userEvent.setup()
    renderApp('/tickets')
    await screen.findByRole('list', { name: 'Support requests' })

    await user.click(screen.getByRole('combobox', { name: 'Sort by' }))
    await user.click(within(screen.getByRole('listbox')).getByRole('option', { name: 'Oldest first' }))

    expect(screen.getByTestId('url')).toHaveTextContent('/tickets?sort=createdAt,asc')
    const { content } = await listTickets({ size: 1, sort: 'createdAt,asc' })
    const list = await screen.findByRole('list', { name: 'Support requests' })
    await waitFor(() => expect(within(list).getAllByRole('link')[0]).toHaveTextContent(content[0].ticketNo))
  })

  it('explains an empty result and clears the filters', async () => {
    const user = userEvent.setup()
    renderApp('/tickets?search=nobody-matches-this')

    expect(await screen.findByText('No tickets match your filters')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Clear filters' }).at(-1)!)
    expect(await screen.findByRole('list', { name: 'Support requests' })).toBeInTheDocument()
  })
})
