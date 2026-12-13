import { expect, test, type Page } from '@playwright/test'
import { CUSTOMER_URL } from '../playwright.config.ts'
import { customer, emails, expectAccessible, png, unique } from './support.ts'

async function fillForm(page: Page, subject: string) {
  const who = customer(Math.random().toString(36).slice(2, 8))
  await page.getByLabel(/^Full name/).fill(who.customerName)
  await page.getByLabel(/^Email/).fill(who.email)
  await page.getByLabel(/^Contact number/).fill(who.contactNo)
  await page.getByLabel(/^Organization/).fill(who.organizationName)
  await page.getByLabel(/^Cloud username/).fill(who.cloudUsername)
  await page.getByLabel(/^Server name or IP address/).fill(who.serverNameOrIp)
  await page.getByRole('combobox', { name: /Request type/ }).click()
  await page.getByRole('option', { name: 'Complaint' }).click()
  await page.getByRole('combobox', { name: /Priority/ }).click()
  await page.getByRole('option', { name: 'High' }).click()
  await page.getByLabel(/^Subject/).fill(subject)
  await page.getByLabel(/^Message/).fill('The application server has been slow since this morning.\nCPU is above 90%.')
  return who
}

const submit = (page: Page) => page.getByRole('button', { name: 'Submit request' }).click()

test.beforeEach(async ({ page }) => {
  await page.goto(CUSTOMER_URL)
  await expect(page.getByRole('heading', { level: 1, name: 'Request cloud support' })).toBeVisible()
})

test('a customer sends a request with screenshots and a CC, and both emails arrive', async ({ page, request }) => {
  const subject = unique('full request')
  const who = await fillForm(page, subject)
  const cc = `it.${Date.now()}@example.com`
  const ccField = page.getByLabel('CC emails')
  await ccField.fill(cc)
  await ccField.press('Enter')
  await expect(page.getByRole('button', { name: cc })).toBeVisible()

  await page.locator('input[type=file]').setInputFiles([png('cpu-usage.png', 40_000), png('slow-page.png', 20_000)])
  await expect(page.getByText(/^2 of 5 files/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove cpu-usage.png' })).toBeVisible()

  await submit(page)

  await expect(page.getByRole('heading', { name: 'Your request has been received' })).toBeFocused()
  const ticketNo = (await page.getByTestId('ticket-number').textContent())!.trim()
  expect(ticketNo).toMatch(/^CW-\d{8}-\d{4}$/)
  await expect(page.getByText(subject)).toBeVisible()
  await expect(page.getByText('2 screenshots')).toBeVisible()

  const [confirmation] = await emails(request, `to:"${who.email}"`)
  expect(confirmation.Subject).toContain(ticketNo)
  expect(confirmation.Cc?.map((c) => c.Address)).toContain(cc)
  await emails(request, `subject:"${ticketNo}" subject:"New Complaint"`)
})

test('the ticket number can be copied', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium lets a test read the clipboard')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await fillForm(page, unique('copy'))
  await submit(page)
  const ticketNo = (await page.getByTestId('ticket-number').textContent())!.trim()
  await page.getByRole('button', { name: 'Copy number' }).click()
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(ticketNo)

  await page.getByRole('button', { name: 'Submit another request' }).click()
  await expect(page.getByLabel(/^Full name/)).toHaveValue('')
})

test('an empty submit moves focus to the first field and lists what is missing', async ({ page }) => {
  await submit(page)
  await expect(page.getByLabel(/^Full name/)).toBeFocused()
  await expect(page.getByText(/fields need attention/)).toBeAttached()
  await expect(page.getByText('Name is required', { exact: true })).toBeVisible()

  await page.getByLabel(/^Email/).fill('not-an-email')
  await page.getByLabel(/^Email/).blur()
  await expect(page.getByText('Enter a valid email address, like name@company.com')).toBeVisible()
})

test('screenshots over the limits are refused before anything is sent', async ({ page }) => {
  const picker = page.locator('input[type=file]')
  await picker.setInputFiles([{ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not an image') }])
  await expect(page.getByText('notes.txt is not a PNG or JPG image.')).toBeVisible()

  await picker.setInputFiles([png('huge.png', 10.5 * 1024 * 1024)])
  await expect(page.getByText('huge.png would take the attachments over the 10 MB limit.')).toBeVisible()

  await picker.setInputFiles(Array.from({ length: 6 }, (_, i) => png(`screen-${i + 1}.png`)))
  await expect(page.getByText('You can attach up to 5 images.')).toBeVisible()
  await expect(page.getByText(/^5 of 5 files/)).toBeVisible()
})

test('a network failure keeps everything typed, and Try again sends it', async ({ page }) => {
  const subject = unique('network failure')
  await fillForm(page, subject)
  await page.route('**/api/tickets', (route) => route.abort('internetdisconnected'), { times: 1 })

  await submit(page)
  await expect(page.getByText('Everything you entered is still here.')).toBeVisible()
  await expect(page.getByLabel(/^Subject/)).toHaveValue(subject)

  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { name: 'Your request has been received' })).toBeVisible()
})

test('a server error offers Try again too', async ({ page }) => {
  const subject = unique('server error')
  await fillForm(page, subject)
  await page.route('**/api/tickets', (route) => route.fulfill({ status: 503, body: '' }), { times: 1 })

  await submit(page)
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { name: 'Your request has been received' })).toBeVisible()
})

test('a double tap on Submit sends one request', async ({ page }) => {
  await fillForm(page, unique('double submit'))
  let posts = 0
  await page.route('**/api/tickets', async (route) => {
    posts++
    await new Promise((resolve) => setTimeout(resolve, 800))
    await route.continue()
  })
  const button = page.getByRole('button', { name: 'Submit request' })
  await button.click()
  await button.click({ force: true, timeout: 1_000 }).catch(() => {})
  await expect(page.getByRole('heading', { name: 'Your request has been received' })).toBeVisible()
  expect(posts).toBe(1)
})

test('dark mode is remembered after a reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible()
})

test('the page fits the screen without sideways scrolling', async ({ page }) => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})

test('the public site refuses the admin API', async ({ request }) => {
  expect((await request.get(`${CUSTOMER_URL}/api/admin/tickets`)).status()).toBe(404)
  expect((await request.post(`${CUSTOMER_URL}/api/auth/login`, { data: {} })).status()).toBe(404)
})

test('the form has no accessibility problems, empty or with errors', async ({ page }) => {
  await expectAccessible(page)
  await submit(page)
  await expect(page.getByText('Name is required', { exact: true })).toBeVisible()
  await expectAccessible(page)
})
