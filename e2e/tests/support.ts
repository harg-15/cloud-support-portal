import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { ADMIN_URL, CUSTOMER_URL, MAILPIT_URL } from '../playwright.config.ts'

export const ADMIN_EMAIL = need('ADMIN_EMAIL')
export const ADMIN_PASSWORD = need('ADMIN_PASSWORD')

function need(name: string) {
  const value = process.env[name]
  if (!value) throw new Error(`Set ${name} (it's in .env)`)
  return value
}

// A real 1x1 PNG; the server checks the file signature
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)
export const png = (name: string, bytes = PNG.length) => ({
  name,
  mimeType: 'image/png',
  buffer: Buffer.concat([PNG, Buffer.alloc(Math.max(0, bytes - PNG.length))]),
})

/** A value no other test run will use, so tests can find their own tickets */
export const unique = (label: string) => `e2e ${label} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export const customer = (n: string) => ({
  customerName: 'Priya Nair',
  // cleanup.ts finds test data by these markers
  email: `e2e.priya.${n}@example.com`,
  contactNo: '+91 98765 43210',
  organizationName: 'Sahyadri Logistics',
  cloudUsername: 'sahyadri-prod',
  serverNameOrIp: 'srv-sahyadri-02',
})

/** Creates a ticket through the public API, as the Customer App does */
export async function createTicket(request: APIRequestContext, subject: string, files = [png('first.png'), png('second.png')]) {
  const n = Math.random().toString(36).slice(2, 8)
  const ticket = {
    ...customer(n),
    ccEmails: '',
    priority: 'HIGH',
    complaintType: 'COMPLAINT',
    subject,
    message: 'Created by the end-to-end tests.',
  }
  const form = new FormData()
  form.append('ticket', new Blob([JSON.stringify(ticket)], { type: 'application/json' }))
  for (const f of files) form.append('files', new Blob([f.buffer], { type: f.mimeType }), f.name)
  const response = await request.post(`${CUSTOMER_URL}/api/tickets`, { multipart: form })
  expect(response.status(), await response.text()).toBe(201)
  return { ...(await response.json()), email: ticket.email } as { ticketNo: string; email: string }
}

export async function adminToken(request: APIRequestContext) {
  const response = await request.post(`${ADMIN_URL}/api/auth/login`, { data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } })
  expect(response.ok()).toBeTruthy()
  return (await response.json()) as { accessToken: string; expiresIn?: number; admin?: unknown }
}

/** Looks a ticket up by number through the Admin API */
export async function findTicket(request: APIRequestContext, ticketNo: string) {
  const { accessToken } = await adminToken(request)
  const response = await request.get(`${ADMIN_URL}/api/admin/tickets?search=${ticketNo}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  const page = (await response.json()) as { content: { id: number; ticketNo: string }[] }
  return page.content.find((t) => t.ticketNo === ticketNo)
}

/** Calls the Admin API as the admin from .env */
export async function adminApi(request: APIRequestContext, method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string, data?: unknown) {
  const { accessToken } = await adminToken(request)
  const response = await request[method](`${ADMIN_URL}/api${path}`, { headers: { Authorization: `Bearer ${accessToken}` }, data })
  expect(response.ok(), `${method.toUpperCase()} ${path}: ${response.status()} ${await response.text()}`).toBeTruthy()
  return response.status() === 204 ? null : response.json()
}

/** Logs in through the login page */
export async function logIn(page: Page, email = ADMIN_EMAIL, password = ADMIN_PASSWORD) {
  await page.goto(`${ADMIN_URL}/login`)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Log in' }).click()
}

/** Logs in, waits for the dashboard, then opens `path` */
export async function openAsAdmin(page: Page, path = '/dashboard') {
  await logIn(page)
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()
  if (path !== '/dashboard') await page.goto(`${ADMIN_URL}${path}`)
}

/** Phones and tablets get a top bar with the navigation in a drawer */
export async function navigate(page: Page, link: string) {
  const menu = page.getByRole('button', { name: 'Open navigation' })
  if (await menu.isVisible()) await menu.click()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: link }).click()
}

/** No accessibility problems axe can find (contrast included: this is a real browser) */
export async function expectAccessible(page: Page) {
  const { default: AxeBuilder } = await import('@axe-core/playwright')
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
}

interface MailSummary {
  ID: string
  Subject: string
  To: { Address: string }[]
  Cc: { Address: string }[] | null
}

/** Waits for emails that match a Mailpit search, e.g. to:"x@example.com" */
export async function emails(request: APIRequestContext, query: string, atLeast = 1) {
  let found: MailSummary[] = []
  await expect
    .poll(
      async () => {
        const response = await request.get(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(query)}`)
        found = ((await response.json()) as { messages: MailSummary[] }).messages
        return found.length
      },
      { timeout: 20_000, message: `emails matching ${query}` },
    )
    .toBeGreaterThanOrEqual(atLeast)
  return found
}

export async function emailCount(request: APIRequestContext, query: string) {
  const response = await request.get(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(query)}`)
  return ((await response.json()) as { messages_count: number }).messages_count
}
