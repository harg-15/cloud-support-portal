import { expect, test } from '@playwright/test'
import { ADMIN_URL, CUSTOMER_URL } from '../playwright.config.ts'

// Plain HTTP checks: they don't depend on the screen size, so they run once
test.beforeEach(({}, testInfo) => test.skip(testInfo.project.name !== 'desktop', 'Same on every device'))

test('the public site only passes on submitting and checking a request, and the assistant', async ({ request }) => {
  expect((await request.get(`${CUSTOMER_URL}/api/admin/tickets`)).status()).toBe(404)
  expect((await request.post(`${CUSTOMER_URL}/api/auth/login`, { data: {} })).status()).toBe(404)
  expect((await request.get(`${CUSTOMER_URL}/api/admin/users`)).status()).toBe(404)
  expect((await request.get(`${CUSTOMER_URL}/actuator/health`)).headers()['content-type']).toContain('text/html')
  expect((await request.get(`${CUSTOMER_URL}/api/tickets`)).status()).toBe(403)
  // The assistant: GET says whether it's on, POST talks to it, nothing else gets through
  expect((await request.get(`${CUSTOMER_URL}/api/chat`)).status()).toBe(200)
  expect((await request.delete(`${CUSTOMER_URL}/api/chat`)).status()).toBe(403)
  const tooBig = { messages: [{ role: 'USER', text: 'x'.repeat(70_000) }] }
  expect((await request.post(`${CUSTOMER_URL}/api/chat`, { data: tooBig })).status()).toBe(413)
})

test('the admin API needs a valid token', async ({ request }) => {
  expect((await request.get(`${ADMIN_URL}/api/admin/tickets`)).status()).toBe(401)
  expect((await request.get(`${ADMIN_URL}/api/admin/users`, { headers: { Authorization: 'Bearer not.a.token' } })).status()).toBe(401)
})

test('both sites send the security headers', async ({ request }) => {
  for (const url of [CUSTOMER_URL, `${ADMIN_URL}/login`]) {
    const headers = (await request.get(url)).headers()
    expect(headers['content-security-policy'], url).toContain("default-src 'self'")
    expect(headers['x-frame-options'], url).toBe('DENY')
    expect(headers['x-content-type-options'], url).toBe('nosniff')
    expect(headers['server'] ?? '', url).not.toMatch(/\d/)
  }
  expect((await request.get(`${ADMIN_URL}/login`)).headers()['x-robots-tag']).toContain('noindex')
})

test('every API answer carries a request id for the logs', async ({ request }) => {
  const response = await request.get(`${ADMIN_URL}/api/admin/tickets`)
  expect(response.headers()['x-request-id']).toMatch(/^[0-9a-f]{32}$/)
})
