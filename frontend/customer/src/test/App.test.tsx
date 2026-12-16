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

  it('has no theme button: light or dark follows the system', () => {
    renderWithTheme(<App />)
    expect(screen.queryByRole('button', { name: /Switch to (dark|light) mode/ })).toBeNull()
  })

  it('still works when storage is blocked', async () => {
    const user = userEvent.setup()
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = () => {
      throw new Error('blocked')
    }
    try {
      renderWithTheme(<App />)
      await user.click(screen.getByRole('button', { name: 'Submit request' }))
      expect(screen.getByRole('heading', { level: 1, name: 'Request cloud support' })).toBeInTheDocument()
    } finally {
      Storage.prototype.setItem = original
    }
  })
})
