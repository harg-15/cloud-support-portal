import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { axeViolations, renderApp, resetApp } from './renderApp.tsx'

async function logIn(email: string, password: string) {
  const user = userEvent.setup()
  await user.type(await screen.findByLabelText(/email/i), email)
  await user.type(screen.getByLabelText(/^password/i), password)
  await user.click(screen.getByRole('button', { name: /log in/i }))
  return user
}

describe('team page', () => {
  beforeEach(() => resetApp())

  it('lists everyone on the team, with their role', async () => {
    renderApp('/team')

    const list = await screen.findByRole('region', { name: 'People (3)' })
    const farah = within(list).getByText('Farah Khan').closest('li') as HTMLElement
    expect(within(farah).getByText('Agent')).toBeInTheDocument()
    expect(within(farah).getByText('farah.khan@compwebsol.in')).toBeInTheDocument()
    expect(within(list).getByText('(you)')).toBeInTheDocument()
    expect(await axeViolations()).toEqual([])
  })

  it('adds a person and shows their temporary password once', async () => {
    const user = userEvent.setup()
    renderApp('/team')

    await user.click(await screen.findByRole('button', { name: 'Add a person' }))
    const form = screen.getByRole('dialog', { name: 'Add a person' })
    await user.type(within(form).getByLabelText(/name/i), 'Priya Nair')
    await user.type(within(form).getByLabelText(/work email/i), 'Priya.Nair@compwebsol.in')
    await user.click(within(form).getByRole('button', { name: 'Add person' }))

    const shown = await screen.findByRole('dialog', { name: 'Temporary password for Priya Nair' })
    expect(within(shown).getByLabelText('Temporary password').textContent).toMatch(/^[A-Za-z2-9]{16}$/)
    expect(within(shown).getByText(/won't see this password again/i)).toBeInTheDocument()
    await user.click(within(shown).getByRole('button', { name: 'Done' }))

    expect(await screen.findByRole('region', { name: 'People (4)' })).toBeInTheDocument()
    expect(screen.getByText('priya.nair@compwebsol.in')).toBeInTheDocument()
  })

  it('says when an email is already on the team', async () => {
    const user = userEvent.setup()
    renderApp('/team')

    await user.click(await screen.findByRole('button', { name: 'Add a person' }))
    const form = screen.getByRole('dialog', { name: 'Add a person' })
    await user.type(within(form).getByLabelText(/name/i), 'Ankit again')
    await user.type(within(form).getByLabelText(/work email/i), 'ankit.rao@compwebsol.in')
    await user.click(within(form).getByRole('button', { name: 'Add person' }))

    expect(await within(form).findByText('Someone on the team already uses ankit.rao@compwebsol.in.')).toBeInTheDocument()
  })

  it('switches someone off', async () => {
    const user = userEvent.setup()
    renderApp('/team')

    await user.click(await screen.findByRole('button', { name: 'Edit Ankit Rao' }))
    const form = screen.getByRole('dialog', { name: 'Edit Ankit Rao' })
    await user.click(within(form).getByRole('switch', { name: 'Can log in' }))
    await user.click(within(form).getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('Saved changes to Ankit Rao.')).toBeInTheDocument()
    const ankit = (await screen.findByText('ankit.rao@compwebsol.in')).closest('li') as HTMLElement
    expect(await within(ankit).findByText("Can't log in")).toBeInTheDocument()
  })

  it("doesn't let an admin lock themselves out", async () => {
    const user = userEvent.setup()
    renderApp('/team')

    await user.click(await screen.findByRole('button', { name: 'Edit Support Admin' }))
    const form = screen.getByRole('dialog', { name: 'Edit Support Admin' })
    expect(within(form).getByRole('switch', { name: 'Can log in' })).toBeDisabled()
    expect(within(form).getByText("You can't change your own role.")).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reset password for Support Admin' })).not.toBeInTheDocument()
  })

  it('resets a password after asking', async () => {
    const user = userEvent.setup()
    renderApp('/team')

    await user.click(await screen.findByRole('button', { name: 'Reset password for Farah Khan' }))
    const confirm = screen.getByRole('dialog', { name: "Reset Farah Khan's password?" })
    await user.click(within(confirm).getByRole('button', { name: 'Reset password' }))

    expect(await screen.findByRole('dialog', { name: 'Temporary password for Farah Khan' })).toBeInTheDocument()
  })
})

describe('agents', () => {
  beforeEach(() => resetApp({ signedIn: false }))

  it("don't see the team page", async () => {
    renderApp('/login')
    await logIn('ankit.rao@compwebsol.in', 'agent-password')

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
    expect(screen.queryAllByRole('link', { name: 'Team' })).toHaveLength(0)
    expect(screen.getAllByRole('link', { name: 'Support Requests' }).length).toBeGreaterThan(0)
  })
})

describe('a new person with a temporary password', () => {
  beforeEach(() => resetApp())

  it('chooses their own password before anything else', async () => {
    let user = userEvent.setup()
    const { unmount } = renderApp('/team')

    await user.click(await screen.findByRole('button', { name: 'Add a person' }))
    const form = screen.getByRole('dialog', { name: 'Add a person' })
    await user.type(within(form).getByLabelText(/name/i), 'Priya Nair')
    await user.type(within(form).getByLabelText(/work email/i), 'priya.nair@compwebsol.in')
    await user.click(within(form).getByRole('button', { name: 'Add person' }))
    const temporary = (await screen.findByLabelText('Temporary password')).textContent ?? ''
    unmount()

    sessionStorage.clear()
    renderApp('/tickets')
    user = await logIn('priya.nair@compwebsol.in', temporary)

    // Sent to their account page instead of the tickets, with no way around it
    expect(await screen.findByRole('heading', { name: 'Choose your password' })).toBeInTheDocument()
    expect(screen.getByTestId('url')).toHaveTextContent('/account')
    expect(screen.queryAllByRole('link', { name: 'Support Requests' })).toHaveLength(0)

    await user.type(screen.getByLabelText(/temporary password/i), temporary)
    await user.type(screen.getByLabelText(/^new password \*/i), 'short')
    await user.type(screen.getByLabelText(/new password again/i), 'short')
    await user.click(screen.getByRole('button', { name: 'Save password and continue' }))
    expect(screen.getAllByText('Use at least 10 characters.').length).toBeGreaterThan(0)

    await user.clear(screen.getByLabelText(/^new password \*/i))
    await user.type(screen.getByLabelText(/^new password \*/i), 'monsoon-ledger-42')
    await user.clear(screen.getByLabelText(/new password again/i))
    await user.type(screen.getByLabelText(/new password again/i), 'monsoon-ledger-42')
    await user.click(screen.getByRole('button', { name: 'Save password and continue' }))

    // Back where they were going
    expect(await screen.findByRole('heading', { name: 'Support Requests' })).toBeInTheDocument()
    expect(screen.getByTestId('url')).toHaveTextContent('/tickets')
  })
})

describe('account page', () => {
  beforeEach(() => resetApp())

  it('says when the current password is wrong', async () => {
    const user = userEvent.setup()
    renderApp('/account')

    await user.type(await screen.findByLabelText(/current password/i), 'not-my-password')
    await user.type(screen.getByLabelText(/^new password \*/i), 'copper-river-1987')
    await user.type(screen.getByLabelText(/new password again/i), 'copper-river-1987')
    await user.click(screen.getByRole('button', { name: 'Change password' }))

    expect(await screen.findByText("Your current password isn't right.")).toBeInTheDocument()
  })

  it('changes the password and keeps this session', async () => {
    const user = userEvent.setup()
    renderApp('/account')

    await user.type(await screen.findByLabelText(/current password/i), 'admin123')
    await user.type(screen.getByLabelText(/^new password \*/i), 'copper-river-1987')
    await user.type(screen.getByLabelText(/new password again/i), 'copper-river-1987')
    await user.click(screen.getByRole('button', { name: 'Change password' }))

    expect(await screen.findByText('Password changed. Other devices have been signed out.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Your account' })).toBeInTheDocument()
  })

  it('checks the two new passwords match', async () => {
    const user = userEvent.setup()
    renderApp('/account')

    await user.type(await screen.findByLabelText(/current password/i), 'admin123')
    await user.type(screen.getByLabelText(/^new password \*/i), 'copper-river-1987')
    await user.type(screen.getByLabelText(/new password again/i), 'copper-river-1986')
    await user.click(screen.getByRole('button', { name: 'Change password' }))

    expect(screen.getByText("This doesn't match the new password.")).toBeInTheDocument()
  })

  it('renames the signed-in person everywhere', async () => {
    const user = userEvent.setup()
    renderApp('/account')

    const name = await screen.findByLabelText(/^name/i)
    await user.clear(name)
    await user.type(name, 'Asha Verma')
    await user.click(screen.getByRole('button', { name: 'Save name' }))

    expect(await screen.findByText('Name saved.')).toBeInTheDocument()
    expect(screen.getAllByText('Asha Verma').length).toBeGreaterThan(0)
    expect(await axeViolations()).toEqual([])
  })
})
