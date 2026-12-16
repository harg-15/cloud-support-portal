// Screenshots of every page of both apps, and an axe check of each one in a real browser.
//
// Start the two apps first:
//   customer: npm run build && npx vite preview --port 4173        (in frontend/customer)
//   admin:    VITE_USE_MOCKS=true npx vite --port 5199             (in frontend/admin)
// then: node capture.mjs --out ../../docs/screenshots [--viewports phone,tablet,desktop] [--modes light,dark]
//
// The customer app's one API call is answered here, so no backend is needed.
// Exits with 1 if axe finds any violation; --no-axe skips the check.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import AxeBuilder from '@axe-core/playwright'
import { chromium } from 'playwright'

const { values: args } = parseArgs({
  allowNegative: true,
  options: {
    out: { type: 'string', default: 'out' },
    viewports: { type: 'string', default: 'phone,tablet,desktop' },
    modes: { type: 'string', default: 'light,dark' },
    customer: { type: 'string', default: 'http://localhost:4173' },
    admin: { type: 'string', default: 'http://localhost:5199' },
    axe: { type: 'boolean', default: true },
    apps: { type: 'string', default: 'customer,admin' },
  },
})

const VIEWPORTS = {
  phone: { width: 390, height: 844 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1440, height: 900 },
}

const TICKET = {
  ticketNo: 'CW-20261210-0007',
  status: 'OPEN',
  attachmentCount: 2,
  createdAt: '2026-12-10T09:15:00Z',
}

const STATUS = {
  ticketNo: 'CW-20261210-0007',
  subject: 'Application server very slow since this morning',
  status: 'IN_PROGRESS',
  createdAt: '2026-12-10T09:15:00Z',
  lastUpdatedAt: '2026-12-10T11:42:00Z',
  replies: [
    {
      body: 'Thanks, Rahul. A backup job was running during business hours and using most of the CPU. We have stopped it and moved it to 2 AM.\n\nPlease check whether the pages are back to normal.',
      sentAt: '2026-12-10T11:42:00Z',
    },
  ],
}

// A small PNG made in the browser, so the form can show real thumbnails
async function pngFile(page, name, hue) {
  const base64 = await page.evaluate((h) => {
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 400
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = `hsl(${h} 30% 96%)`
    ctx.fillRect(0, 0, 640, 400)
    ctx.fillStyle = `hsl(${h} 45% 45%)`
    for (let i = 0; i < 12; i++) ctx.fillRect(40 + i * 48, 360 - ((i * 37) % 260) - 40, 30, ((i * 37) % 260) + 40)
    return canvas.toDataURL('image/png').split(',')[1]
  }, hue)
  return { name, mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') }
}

async function choose(page, label, option) {
  await page.getByRole('combobox', { name: label }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

async function fillCustomerForm(page) {
  await page.getByLabel(/full name/i).fill('Rahul Sharma')
  await page.getByRole('textbox', { name: /^email/i }).fill('rahul@sahyadri-logistics.example.in')
  const cc = page.getByRole('combobox', { name: /cc emails/i })
  await cc.fill('it@sahyadri-logistics.example.in')
  await cc.press('Enter')
  await page.getByLabel(/contact number/i).fill('+91 98765 43210')
  await page.getByLabel(/organi[sz]ation/i).fill('Sahyadri Logistics')
  await page.getByLabel(/cloud username/i).fill('sahyadri-prod')
  await page.getByLabel(/server name or ip/i).fill('srv-sahyadri-02')
  await choose(page, /request type/i, 'Complaint')
  await choose(page, /priority/i, 'High')
  await page.getByLabel(/subject/i).fill('Application server very slow since this morning')
  await page.getByLabel(/^message/i).fill(
    'Pages that normally load in a second take 15–20 seconds. CPU stays above 90% on the monitoring graph.\n\nWe have not deployed anything this week.',
  )
  await page.locator('input[type="file"]').setInputFiles([
    await pngFile(page, 'cpu-usage.png', 265),
    await pngFile(page, 'slow-page.png', 200),
  ])
}

const customerPages = [
  { name: 'customer-form', go: async (page, base) => page.goto(base) },
  {
    name: 'customer-form-filled',
    go: async (page, base) => {
      await page.goto(base)
      await fillCustomerForm(page)
    },
  },
  {
    name: 'customer-errors',
    go: async (page, base) => {
      await page.goto(base)
      await page.getByRole('button', { name: /submit request/i }).click()
    },
  },
  {
    name: 'customer-success',
    go: async (page, base) => {
      await page.route('**/api/tickets', (route) =>
        route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(TICKET) }),
      )
      await page.goto(base)
      await fillCustomerForm(page)
      await page.getByRole('button', { name: /submit request/i }).click()
      await page.getByTestId('ticket-number').waitFor()
    },
  },
  {
    name: 'customer-status',
    go: async (page, base) => {
      await page.route('**/api/tickets/status', (route) =>
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(STATUS) }),
      )
      await page.goto(`${base}/status`)
      await page.getByLabel(/ticket number/i).fill(STATUS.ticketNo)
      await page.getByLabel(/email/i).fill('rahul@sahyadri-logistics.example.in')
      await page.getByRole('button', { name: /check status/i }).click()
      await page.getByText(/backup job/).waitFor()
    },
  },
  {
    name: 'customer-assistant',
    go: async (page, base) => {
      await page.route('**/api/chat', (route) =>
        route.request().method() === 'GET'
          ? route.fulfill({ contentType: 'application/json', body: '{"enabled":true}' })
          : route.fulfill({ contentType: 'text/event-stream', body: ASSISTANT_REPLY }),
      )
      await page.goto(base)
      await page.getByRole('button', { name: 'Ask the AI assistant' }).click()
      await page.getByRole('button', { name: 'Our website is down' }).click()
      await page.getByRole('button', { name: /Continue to the request form/ }).waitFor()
    },
  },
]

// What the assistant answers for "Our website is down": urgent, so a request straight away
const ASSISTANT_REPLY = [
  ['text', { text: "Sorry about that. A site that's down for everyone needs our team, so here's a request ready to send.\n\nMeanwhile, check whether it opens on mobile data too; if it does, the problem is your office network." }],
  ['action', {
    type: 'request_draft',
    subject: 'Company website is down',
    description: 'Our website is not opening for anyone since this morning. It shows an error instead of the home page.',
    complaintType: 'COMPLAINT',
    priority: 'HIGH',
  }],
  ['done', {}],
].map(([event, data]) => `event:${event}\ndata:${JSON.stringify(data)}\n\n`).join('')

async function adminLogin(page, base) {
  await page.goto(`${base}/login`)
  await page.getByLabel(/email/i).fill('admin@compwebsol.in')
  await page.getByLabel(/^password/i).fill('admin123')
  await page.getByRole('button', { name: /^log in$/i }).click()
  await page.waitForURL(/dashboard/)
}

const adminPages = [
  { name: 'admin-login', go: async (page, base) => page.goto(`${base}/login`) },
  {
    name: 'admin-dashboard',
    go: async (page, base) => {
      await adminLogin(page, base)
      await page.getByText(/recent tickets/i).first().waitFor()
    },
  },
  {
    name: 'admin-tickets',
    go: async (page, base) => {
      await adminLogin(page, base)
      await page.goto(`${base}/tickets`)
      await page.getByText(/tickets in total/).waitFor()
    },
  },
  {
    name: 'admin-ticket-detail',
    go: async (page, base) => {
      await adminLogin(page, base)
      // A resolved ticket has notes, replies and usually screenshots
      await page.goto(`${base}/tickets?status=RESOLVED`)
      await page.getByText(/matching/).waitFor()
      await page.locator('a[href^="/tickets/"]').first().click()
      await page.getByRole('heading', { name: /Notes & replies/ }).waitFor()
    },
  },
  {
    name: 'admin-team',
    go: async (page, base) => {
      await adminLogin(page, base)
      await page.goto(`${base}/team`)
      await page.getByRole('heading', { name: /People/ }).waitFor()
    },
  },
  {
    name: 'admin-account',
    go: async (page, base) => {
      await adminLogin(page, base)
      await page.goto(`${base}/account`)
      await page.getByRole('heading', { name: 'Your account' }).waitFor()
    },
  },
  { name: 'admin-not-found', go: async (page, base) => page.goto(`${base}/nowhere`) },
]

const viewports = args.viewports.split(',')
const modes = args.modes.split(',')
mkdirSync(args.out, { recursive: true })
const report = []

const browser = await chromium.launch()
for (const [app, pages, base] of [
  ['customer', customerPages, args.customer],
  ['admin', adminPages, args.admin],
].filter(([app]) => args.apps.split(',').includes(app))) {
  for (const mode of modes) {
    for (const viewportName of viewports) {
      for (const { name, go } of pages) {
        const context = await browser.newContext({
          viewport: VIEWPORTS[viewportName],
          colorScheme: mode,
          reducedMotion: 'reduce',
        })
        const page = await context.newPage()
        // The assistant's button shows on every customer page, as on the live site
        if (app === 'customer') {
          await page.route('**/api/chat', (route) =>
            route.fulfill({ contentType: 'application/json', body: '{"enabled":true}' }),
          )
        }
        await go(page, base)
        await page.waitForLoadState('networkidle')
        // Let skeletons, images and fonts settle
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(600)
        // A full-page capture leaves sticky bars stuck mid-page; show everything in its natural place
        await page.evaluate(() => {
          for (const el of document.querySelectorAll('*')) {
            if (getComputedStyle(el).position === 'sticky') el.style.position = 'static'
          }
        })
        const file = `${name}-${viewportName}-${mode}.png`
        await page.screenshot({ path: join(args.out, file), fullPage: true })

        if (args.axe) {
          const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
          for (const v of result.violations) {
            report.push({ file, id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map((n) => n.target.join(' ')), html: v.nodes.slice(0, 2).map((n) => n.html.slice(0, 200)), why: v.nodes[0]?.failureSummary?.slice(0, 300) })
          }
        }
        console.log(file)
        await context.close()
      }
    }
  }
}
await browser.close()

writeFileSync('axe-report.json', JSON.stringify(report, null, 2))
if (args.axe) {
  console.log(report.length ? `axe: ${report.length} violations, see axe-report.json` : 'axe: no violations')
  process.exitCode = report.length ? 1 : 0
}
