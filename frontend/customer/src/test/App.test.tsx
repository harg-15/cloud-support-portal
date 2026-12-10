import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../App.tsx'
import { axeViolations, renderWithTheme } from './render.tsx'

describe('App', () => {
  afterEach(() => {
    localStorage.clear()
    document.documentElement.className = ''
  })

  it('has a header, main landmark, skip link and footer contact details', async () => {
    const { container } = renderWithTheme(<App />)

    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main')
    expect(screen.getByRole('link', { name: 'Skip to the form' })).toHaveAttribute('href', '#main')
    expect(screen.getByRole('heading', { level: 1, name: 'Request cloud support' })).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toHaveTextContent('CompWeb Solutions Pvt. Ltd.')
    expect(await axeViolations(container)).toEqual([])
  })

  it('switches to dark mode and remembers the choice', async () => {
    const user = userEvent.setup()
    const { unmount } = renderWithTheme(<App />)

    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }))

    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('mui-mode')).toBe('dark')
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument()

    unmount()
    renderWithTheme(<App />)
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Switch to light mode' }))
    expect(document.documentElement).toHaveClass('light')
    expect(localStorage.getItem('mui-mode')).toBe('light')
  })

  it('still works when storage is blocked', async () => {
    const user = userEvent.setup()
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = () => {
      throw new Error('blocked')
    }
    try {
      renderWithTheme(<App />)
      await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }))
      expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument()
    } finally {
      Storage.prototype.setItem = original
    }
  })
})
