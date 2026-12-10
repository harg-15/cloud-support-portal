import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { listTickets } from '../api/tickets.ts'
import { axeViolations, matchViewport, renderApp, resetApp } from './renderApp.tsx'

describe('accessibility (axe)', () => {
  beforeEach(() => resetApp())

  it('login page', async () => {
    sessionStorage.clear()
    resetApp({ signedIn: false })
    renderApp('/login')
    await screen.findByRole('heading', { name: 'Log in' })
    expect(await axeViolations()).toEqual([])
  })

  it('dashboard', async () => {
    renderApp('/dashboard')
    await screen.findByRole('link', { name: /^Open \d+ \d+% of all tickets$/ })
    await screen.findByRole('heading', { name: 'Recent tickets' })
    expect(await axeViolations()).toEqual([])
  })

  it('ticket list', async () => {
    renderApp('/tickets')
    await screen.findByText('60 tickets in total')
    expect(await axeViolations()).toEqual([])
  })

  it('ticket list as cards on a phone', async () => {
    matchViewport(390)
    renderApp('/tickets')
    await screen.findByRole('list', { name: 'Support requests' })
    expect(await axeViolations()).toEqual([])
  })

  it('ticket detail and the attachment lightbox', async () => {
    const user = userEvent.setup()
    const { content } = await listTickets({ status: 'RESOLVED', size: 100 })
    const ticket = content.find((t) => t.attachmentCount > 0)!
    renderApp(`/tickets/${ticket.id}`)
    await screen.findByRole('list', { name: 'Notes and replies' })
    expect(await axeViolations()).toEqual([])

    const [preview] = await screen.findAllByRole('button', { name: /^preview /i })
    await user.click(preview)
    await screen.findByRole('dialog')
    expect(await axeViolations()).toEqual([])
  })

  it('page not found', async () => {
    renderApp('/nowhere')
    await screen.findByRole('heading', { name: 'Page not found' })
    expect(await axeViolations()).toEqual([])
  })
})
