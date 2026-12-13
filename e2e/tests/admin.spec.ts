import { expect, test } from '@playwright/test'
import { ADMIN_URL } from '../playwright.config.ts'
import { ADMIN_EMAIL, createTicket, emails, expectAccessible, findTicket, logIn, navigate, openAsAdmin, unique } from './support.ts'

test('a wrong password is refused, and the right one opens the dashboard', async ({ page }) => {
  await logIn(page, ADMIN_EMAIL, 'not-the-password')
  await expect(page.getByText('Invalid email or password.')).toBeVisible()
  await expectAccessible(page)

  await openAsAdmin(page)
  await expect(page.getByRole('region', { name: 'Ticket counts' }).or(page.getByLabel('Ticket counts'))).toBeVisible()
  await expectAccessible(page)
})

test('pages need a login, and come back after it', async ({ page }) => {
  await page.goto(`${ADMIN_URL}/tickets?status=OPEN`)
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
  await logIn(page)
  await expect(page).toHaveURL(/\/dashboard|\/tickets\?status=OPEN/)
})

test('an agent finds a ticket by number and opens it', async ({ page, request }) => {
  const subject = unique('search')
  const { ticketNo } = await createTicket(request, subject)
  await openAsAdmin(page)
  await navigate(page, 'Support Requests')
  await expect(page.getByRole('heading', { level: 1, name: 'Support Requests' })).toBeVisible()

  await page.getByLabel('Search').fill(ticketNo)
  await page.getByRole('link', { name: new RegExp(ticketNo) }).first().click()

  await expect(page.getByRole('heading', { level: 1, name: ticketNo })).toBeVisible()
  await expect(page.getByText(subject)).toBeVisible()
  await expect(page.getByRole('button', { name: /Preview first\.png/ })).toBeVisible()
  await expectAccessible(page)
})

test('the whole life of a ticket: status, edit, note, reply, history, delete', async ({ page, request }) => {
  const subject = unique('lifecycle')
  const { ticketNo, email } = await createTicket(request, subject)
  const { id } = (await findTicket(request, ticketNo))!
  await openAsAdmin(page, `/tickets/${id}`)
  await expect(page.getByRole('heading', { level: 1, name: ticketNo })).toBeVisible()

  // Status, after confirming
  await page.getByRole('combobox', { name: 'Change status to' }).click()
  await page.getByRole('option', { name: 'In Progress' }).click()
  await page.getByRole('button', { name: 'Update' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Change status' }).click()
  await expect(page.getByText('Status changed to In Progress.')).toBeVisible()

  // Edit priority
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const edit = page.getByRole('dialog', { name: `Edit ${ticketNo}` })
  await edit.getByRole('combobox', { name: 'Priority' }).click()
  await page.getByRole('option', { name: 'Low' }).click()
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText('Ticket updated.')).toBeVisible()

  // A note stays inside; a reply is emailed to the customer
  await page.getByRole('textbox', { name: 'Note or reply' }).fill('Checked the load balancer, all fine.')
  await page.getByRole('button', { name: 'Add internal note' }).click()
  await expect(page.getByRole('listitem', { name: /Internal note by/ })).toBeVisible()
  await page.getByRole('textbox', { name: 'Note or reply' }).fill('We found the cause and fixed it.')
  await page.getByRole('button', { name: 'Send reply to customer' }).click()
  await page.getByRole('dialog', { name: 'Send this reply to the customer?' }).getByRole('button', { name: 'Send reply' }).click()
  await expect(page.getByRole('listitem', { name: /Reply to customer by/ })).toBeVisible()
  const [reply] = await emails(request, `to:"${email}" subject:"${ticketNo}"`, 2)
  expect(reply.Subject).toContain(ticketNo)

  // Everything is in the history, newest first
  const history = page.getByRole('region', { name: 'History' })
  await expect(history.getByText('replied to the customer')).toBeVisible()
  await expect(history.getByText('added an internal note')).toBeVisible()
  await expect(history.getByText('changed priority from High to Low')).toBeVisible()
  await expect(history.getByText('changed status from Open to In Progress')).toBeVisible()
  await expect(history.getByText('submitted the request')).toBeVisible()
  await expect(history.getByRole('listitem').first()).toContainText('replied to the customer')
  await expectAccessible(page)

  // Delete, after confirming
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await page.getByRole('dialog', { name: `Delete ${ticketNo}?` }).getByRole('button', { name: 'Delete ticket' }).click()
  await expect(page).toHaveURL(/\/tickets$/)
  await expect(page.getByText(`Ticket ${ticketNo} deleted.`)).toBeVisible()
  await page.goto(`${ADMIN_URL}/tickets/${id}`)
  await expect(page.getByRole('heading', { name: 'Ticket not found' })).toBeVisible()
})

test('a closed ticket is final', async ({ page, request }) => {
  const { ticketNo } = await createTicket(request, unique('closed'))
  const { id } = (await findTicket(request, ticketNo))!
  await openAsAdmin(page, `/tickets/${id}`)
  await page.getByRole('combobox', { name: 'Change status to' }).click()
  await page.getByRole('option', { name: 'Closed' }).click()
  await page.getByRole('button', { name: 'Update' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Change status' }).click()

  await expect(page.getByRole('button', { name: 'Edit', exact: true })).toBeDisabled()
  await expect(page.getByRole('textbox', { name: 'Note or reply' })).toHaveCount(0)
})

test('an expired session goes back to the login page and says why', async ({ page }) => {
  await openAsAdmin(page)
  await page.evaluate(() => {
    const key = 'support-admin.session'
    const session = JSON.parse(sessionStorage.getItem(key)!)
    sessionStorage.setItem(key, JSON.stringify({ ...session, token: 'expired.or.tampered' }))
  })
  await navigate(page, 'Support Requests')
  await expect(page.getByText('Your session expired, please log in again.')).toBeVisible()
})

test('logging out ends the session', async ({ page }) => {
  await openAsAdmin(page)
  const menu = page.getByRole('button', { name: /account menu|Admin/ }).first()
  await menu.click()
  await page.getByRole('menuitem', { name: 'Log out' }).click()
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
  await page.goto(`${ADMIN_URL}/dashboard`)
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
})

test('the admin pages fit the screen without sideways scrolling', async ({ page }) => {
  await openAsAdmin(page)
  for (const path of ['/dashboard', '/tickets', '/team', '/account']) {
    await page.goto(`${ADMIN_URL}${path}`)
    await page.waitForLoadState('networkidle')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0)
  }
})
