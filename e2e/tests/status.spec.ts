import { expect, test } from '@playwright/test'
import { CUSTOMER_URL } from '../playwright.config.ts'
import { adminApi, createTicket, expectAccessible, findTicket, unique } from './support.ts'

async function check(page: import('@playwright/test').Page, ticketNo: string, email: string) {
  await page.getByLabel(/Ticket number/).fill(ticketNo)
  await page.getByLabel(/Email address/).fill(email)
  await page.getByRole('button', { name: 'Check status' }).click()
}

test.beforeEach(async ({ page }) => {
  await page.goto(`${CUSTOMER_URL}/status`)
  await expect(page.getByRole('heading', { level: 1, name: 'Check a request' })).toBeVisible()
})

test('a customer sees the status and the replies, never the internal notes', async ({ page, request }) => {
  const subject = unique('status page')
  const { ticketNo, email } = await createTicket(request, subject)
  const { id } = (await findTicket(request, ticketNo))!
  await adminApi(request, 'post', `/admin/tickets/${id}/comments`, { type: 'INTERNAL_NOTE', body: 'Billing is overdue, ask finance first.' })
  await adminApi(request, 'post', `/admin/tickets/${id}/comments`, { type: 'CUSTOMER_REPLY', body: 'We restarted the server; please check again.' })
  await adminApi(request, 'patch', `/admin/tickets/${id}/status`, { status: 'IN_PROGRESS' })

  // Pasted with spaces and in lower case, as people do
  await check(page, ` ${ticketNo.toLowerCase()} `, email.toUpperCase())

  const result = page.getByRole('region', { name: subject })
  await expect(result.getByText('Someone on the support team is working on it.')).toBeVisible()
  await expect(result.locator('[aria-current="step"]')).toHaveText('In progress')
  await expect(result.getByText('We restarted the server; please check again.')).toBeVisible()
  await expect(page.getByText(/Billing is overdue/)).toHaveCount(0)
  await expect(page.getByText(/Test Admin|Admin,/)).toHaveCount(0)
  await expectAccessible(page)
})

test('a new request shows that no reply has been sent yet', async ({ page, request }) => {
  const { ticketNo, email } = await createTicket(request, unique('no replies'))
  await check(page, ticketNo, email)
  await expect(page.getByText(/No replies yet/)).toBeVisible()
  await expect(page.locator('[aria-current="step"]')).toHaveText('Open')
})

test("the wrong email finds nothing, and doesn't say which part was wrong", async ({ page, request }) => {
  const { ticketNo } = await createTicket(request, unique('wrong email'))
  await check(page, ticketNo, 'e2e.someone.else@example.com')
  await expect(page.getByText('No request found')).toBeVisible()
  await expect(page.getByText(/Check both against your confirmation email/)).toBeVisible()

  await page.getByLabel(/Ticket number/).fill('CW-20000101-0001')
  await page.getByRole('button', { name: 'Check status' }).click()
  await expect(page.getByText('No request found')).toBeVisible()
})

test('the form explains a ticket number in the wrong shape', async ({ page }) => {
  await check(page, '12345', 'not-an-email')
  await expect(page.getByText('Ticket numbers look like CW-20261213-0001.')).toBeVisible()
  await expect(page.getByText('Enter a valid email address.')).toBeVisible()
  await expectAccessible(page)
})

test('a deleted request is not found', async ({ page, request }) => {
  const { ticketNo, email } = await createTicket(request, unique('deleted'))
  const { id } = (await findTicket(request, ticketNo))!
  await adminApi(request, 'delete', `/admin/tickets/${id}`)
  await check(page, ticketNo, email)
  await expect(page.getByText('No request found')).toBeVisible()
})

test('the lookup is only a POST, so the email never goes into a URL', async ({ request }) => {
  expect((await request.get(`${CUSTOMER_URL}/api/tickets/status?ticketNo=x&email=y`)).status()).toBe(403)
})
