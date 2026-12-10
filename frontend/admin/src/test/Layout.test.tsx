import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { renderApp, resetApp } from './renderApp.tsx'

describe('admin layout', () => {
  beforeEach(() => resetApp())

  it('switches to dark mode and remembers the choice', async () => {
    const user = userEvent.setup()
    const { unmount } = renderApp('/dashboard')

    await user.click((await screen.findAllByRole('button', { name: 'Switch to dark mode' }))[0])

    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('mui-mode')).toBe('dark')
    expect(screen.getAllByRole('button', { name: 'Switch to light mode' }).length).toBeGreaterThan(0)

    unmount()
    renderApp('/dashboard')
    expect((await screen.findAllByRole('button', { name: 'Switch to light mode' })).length).toBeGreaterThan(0)
  })

  it('keeps working when the browser blocks storage', async () => {
    const user = userEvent.setup()
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key.startsWith('mui-')) throw new Error('blocked')
      return original.call(this, key, value)
    }
    try {
      renderApp('/dashboard')
      await user.click((await screen.findAllByRole('button', { name: 'Switch to dark mode' }))[0])
      expect(document.documentElement).toHaveClass('dark')
    } finally {
      Storage.prototype.setItem = original
    }
  })

  it('shows who is signed in in the account menu', async () => {
    const user = userEvent.setup()
    renderApp('/dashboard')

    await user.click((await screen.findAllByRole('button', { name: /Support Admin/ }))[0])
    const menu = await screen.findByRole('menu')
    expect(within(menu).getByText('admin@compwebsol.in')).toBeInTheDocument()
    expect(within(menu).getByRole('menuitem', { name: 'Log out' })).toBeInTheDocument()
  })

  it('opens the navigation drawer from the menu button', async () => {
    const user = userEvent.setup()
    renderApp('/dashboard')

    // jsdom applies every media query, so the phone top bar counts as hidden here
    await user.click(await screen.findByRole('button', { name: 'Open navigation', hidden: true }))
    const drawer = await screen.findByRole('presentation', { hidden: true })
    expect(drawer.querySelector('.MuiBackdrop-root')).toHaveStyle({ opacity: '1' })
    await user.click(within(drawer).getByRole('link', { name: 'Support Requests', hidden: true }))

    expect(await screen.findByText('60 tickets in total')).toBeInTheDocument()
    expect(screen.getByTestId('url')).toHaveTextContent('/tickets')
  })

  it('has a skip link and labelled landmarks', async () => {
    renderApp('/dashboard')
    await screen.findByRole('heading', { name: 'Dashboard' })

    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main')
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main')
    expect(screen.getAllByRole('navigation', { name: 'Main' }).length).toBeGreaterThan(0)
  })
})
