import { expect, test, type Browser, type Page } from '@playwright/test'
import { ADMIN_URL } from '../playwright.config.ts'
import { expectAccessible, logIn, navigate, openAsAdmin } from './support.ts'

const newEmail = () => `e2e.${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}@compwebsol.in`

/** Adds someone on the Team page and returns the temporary password it shows */
async function addPerson(page: Page, name: string, email: string, role: 'Agent' | 'Admin' = 'Agent') {
  await page.goto(`${ADMIN_URL}/team`)
  await page.getByRole('button', { name: 'Add a person' }).click()
  const form = page.getByRole('dialog', { name: 'Add a person' })
  await form.getByLabel(/^Name/).fill(name)
  await form.getByLabel(/Work email/).fill(email)
  if (role === 'Admin') {
    await form.getByRole('combobox', { name: /Role/ }).click()
    await page.getByRole('option', { name: 'Admin' }).click()
  }
  await form.getByRole('button', { name: 'Add person' }).click()
  const shown = page.getByRole('dialog', { name: `Temporary password for ${name}` })
  const password = (await shown.getByLabel('Temporary password').textContent())!.trim()
  expect(password).toMatch(/^[A-Za-z2-9]{16}$/)
  await shown.getByRole('button', { name: 'Done' }).click()
  return password
}

/** Someone's row on the Team page. Names repeat across runs and devices, emails don't */
const row = (page: Page, email: string) => page.getByRole('listitem').filter({ hasText: email })

/** A second person on their own device */
async function asSomeoneElse(browser: Browser, email: string, password: string) {
  const context = await browser.newContext()
  const page = await context.newPage()
  await logIn(page, email, password)
  return page
}

async function choosePassword(page: Page, temporary: string, chosen: string) {
  await expect(page.getByRole('heading', { name: 'Choose your password' })).toBeVisible()
  await page.getByLabel(/Temporary password/).fill(temporary)
  await page.getByLabel(/^New password\W*$/).fill(chosen)
  await page.getByLabel(/^New password again/).fill(chosen)
  await page.getByRole('button', { name: 'Save password and continue' }).click()
}

// Saving the password goes on to the dashboard, or to the page they tried to open first
const onDashboard = (page: Page) =>
  expect(page.getByRole('heading', { level: 1, name: /^(Dashboard|Support Requests)$/ })).toBeVisible()

test('a new agent chooses a password, works on tickets, and cannot manage the team', async ({ page, browser }) => {
  await openAsAdmin(page)
  const email = newEmail()
  const temporary = await addPerson(page, 'Rahul Mehta', email)
  await expect(page.getByText(email)).toBeVisible()
  await expectAccessible(page)

  const agent = await asSomeoneElse(browser, email, temporary)
  // Nothing else opens until the temporary password is replaced
  await expect(agent).toHaveURL(/\/account/)
  await agent.goto(`${ADMIN_URL}/tickets`)
  await expect(agent).toHaveURL(/\/account/)
  await expectAccessible(agent)

  await choosePassword(agent, temporary, 'short')
  await expect(agent.getByText('Use at least 10 characters.').first()).toBeVisible()
  await choosePassword(agent, temporary, 'monsoon-ledger-2026')
  await onDashboard(agent)

  // Tickets yes, team no
  await navigate(agent, 'Support Requests')
  await expect(agent.getByRole('heading', { level: 1, name: 'Support Requests' })).toBeVisible()
  const menu = agent.getByRole('button', { name: 'Open navigation' })
  if (await menu.isVisible()) await menu.click()
  await expect(agent.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Team' })).toHaveCount(0)
  await agent.goto(`${ADMIN_URL}/team`)
  await expect(agent).toHaveURL(/\/dashboard/)

  // The temporary password no longer works
  await agent.context().clearCookies()
  await agent.evaluate(() => sessionStorage.clear())
  await logIn(agent, email, temporary)
  await expect(agent.getByText('Invalid email or password.')).toBeVisible()
  await agent.context().close()
})

test('switching someone off signs them out at once', async ({ page, browser }) => {
  await openAsAdmin(page)
  const email = newEmail()
  const temporary = await addPerson(page, 'Farah Khan', email)
  const agent = await asSomeoneElse(browser, email, temporary)
  await choosePassword(agent, temporary, 'copper-river-1987')
  await onDashboard(agent)

  await row(page, email).getByRole('button', { name: 'Edit Farah Khan' }).click()
  const form = page.getByRole('dialog', { name: 'Edit Farah Khan' })
  await form.getByRole('switch', { name: 'Can log in' }).click()
  await form.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Saved changes to Farah Khan.')).toBeVisible()
  await expect(row(page, email).getByText("Can't log in")).toBeVisible()
  await expectAccessible(page)

  // Their next request ends on the login page (the dashboard's own refresh may get there first)
  await agent.goto(`${ADMIN_URL}/tickets`)
  await expect(agent.getByText('Your session expired, please log in again.')).toBeVisible()
  await logIn(agent, email, 'copper-river-1987')
  await expect(agent.getByText('Invalid email or password.')).toBeVisible()
  await agent.context().close()
})

test('a password reset ends their sessions and gives a new temporary password', async ({ page, browser }) => {
  await openAsAdmin(page)
  const email = newEmail()
  const temporary = await addPerson(page, 'Ankit Rao', email)
  const agent = await asSomeoneElse(browser, email, temporary)
  await choosePassword(agent, temporary, 'granite-orchard-77')
  await onDashboard(agent)

  await row(page, email).getByRole('button', { name: 'Reset password for Ankit Rao' }).click()
  await page.getByRole('dialog', { name: "Reset Ankit Rao's password?" }).getByRole('button', { name: 'Reset password' }).click()
  const fresh = (await page.getByRole('dialog', { name: 'Temporary password for Ankit Rao' }).getByLabel('Temporary password').textContent())!.trim()
  expect(fresh).not.toBe(temporary)

  await agent.goto(`${ADMIN_URL}/tickets`)
  await expect(agent.getByText('Your session expired, please log in again.')).toBeVisible()
  await logIn(agent, email, fresh)
  await expect(agent.getByRole('heading', { name: 'Choose your password' })).toBeVisible()
  await agent.context().close()
})

test('an admin cannot lock themselves out', async ({ page }) => {
  await openAsAdmin(page, '/team')
  await page.getByRole('listitem').filter({ hasText: '(you)' }).getByRole('button', { name: /^Edit / }).click()
  const form = page.getByRole('dialog')
  await expect(form.getByRole('switch', { name: 'Can log in' })).toBeDisabled()
  await expect(form.getByText("You can't change your own role.")).toBeVisible()
})

test('an email can only be on the team once', async ({ page }) => {
  await openAsAdmin(page)
  const email = newEmail()
  await addPerson(page, 'Priya Nair', email)
  await page.getByRole('button', { name: 'Add a person' }).click()
  const form = page.getByRole('dialog', { name: 'Add a person' })
  await form.getByLabel(/^Name/).fill('Priya again')
  await form.getByLabel(/Work email/).fill(email.toUpperCase())
  await form.getByRole('button', { name: 'Add person' }).click()
  await expect(form.getByText(`Someone on the team already uses ${email}.`)).toBeVisible()
})

test('everyone can rename themselves and change their password', async ({ page, browser }) => {
  await openAsAdmin(page)
  const email = newEmail()
  const temporary = await addPerson(page, 'Sneha Patil', email)
  const person = await asSomeoneElse(browser, email, temporary)
  await choosePassword(person, temporary, 'saffron-kettle-31')
  await onDashboard(person)

  await person.goto(`${ADMIN_URL}/account`)
  const name = person.getByRole('textbox', { name: /^Name/ })
  await name.fill('Sneha P. Patil')
  await person.getByRole('button', { name: 'Save name' }).click()
  await expect(person.getByText('Name saved.')).toBeVisible()

  await person.getByLabel(/Current password/).fill('wrong-password-1')
  await person.getByLabel(/^New password\W*$/).fill('teak-lantern-2027')
  await person.getByLabel(/^New password again/).fill('teak-lantern-2027')
  await person.getByRole('button', { name: 'Change password' }).click()
  await expect(person.getByText("Your current password isn't right.")).toBeVisible()

  await person.getByLabel(/Current password/).fill('saffron-kettle-31')
  await person.getByRole('button', { name: 'Change password' }).click()
  await expect(person.getByText('Password changed. Other devices have been signed out.')).toBeVisible()
  await expectAccessible(person)
  await person.context().close()
})
