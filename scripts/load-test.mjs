#!/usr/bin/env node
// Load test for the running Docker stack, through the two nginx sites like real users.
//
//   docker compose --profile app up -d --build
//   ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/load-test.mjs [--tickets 300] [--concurrency 25]
//
// Customers submit tickets with a screenshot while admins page, search and open tickets at
// the same time. Every ticket it creates has a subject starting with "[load test]" and is
// deleted at the end, so it can run against a database you care about.
// Needs Node 22 or later, and nothing else.
import { parseArgs } from 'node:util'

const { values } = parseArgs({
  options: {
    tickets: { type: 'string', default: '300' },
    concurrency: { type: 'string', default: '25' },
    customer: { type: 'string', default: 'http://localhost:8081' },
    admin: { type: 'string', default: 'http://localhost:8082' },
  },
})
const TICKETS = Number(values.tickets)
const CONCURRENCY = Number(values.concurrency)
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD')
  process.exit(2)
}

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)
const TAG = '[load test]'

const results = {}
async function timed(name, request, expected) {
  const start = performance.now()
  let status = 0
  let body
  try {
    const response = await request()
    status = response.status
    body = response.headers.get('content-type')?.includes('json') ? await response.json() : await response.arrayBuffer()
  } catch {
    status = 0
  }
  const ms = performance.now() - start
  const bucket = (results[name] ??= { times: [], failures: {} })
  bucket.times.push(ms)
  if (status !== expected) bucket.failures[status] = (bucket.failures[status] ?? 0) + 1
  return status === expected ? body : undefined
}

function submit(n) {
  const form = new FormData()
  const ticket = {
    customerName: `Load Tester ${n}`,
    email: `load${n}@example.com`,
    ccEmails: '',
    priority: ['LOW', 'MEDIUM', 'HIGH'][n % 3],
    complaintType: n % 2 ? 'COMPLAINT' : 'REQUIREMENT',
    contactNo: '+91 9876543210',
    organizationName: 'Example Pvt Ltd',
    cloudUsername: `load${n}`,
    serverNameOrIp: `srv-load-${n}`,
    subject: `${TAG} ticket ${n}`,
    message: 'Created by scripts/load-test.mjs and deleted when it finishes.',
  }
  form.append('ticket', new Blob([JSON.stringify(ticket)], { type: 'application/json' }))
  form.append('files', new Blob([PNG], { type: 'image/png' }), `screen-${n}.png`)
  return timed('customer: submit ticket', () => fetch(`${values.customer}/api/tickets`, { method: 'POST', body: form }), 201)
}

async function pool(count, worker) {
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, count) }, async () => {
      while (next < count) await worker(next++)
    }),
  )
}

const login = await fetch(`${values.admin}/api/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
})
if (!login.ok) {
  console.error(`Admin login failed: ${login.status}`)
  process.exit(1)
}
const { accessToken } = await login.json()
const auth = { Authorization: `Bearer ${accessToken}` }
const admin = (path) => fetch(`${values.admin}/api/admin${path}`, { headers: auth })

console.log(`${TICKETS} tickets, ${CONCURRENCY} at a time, with admins browsing alongside...`)
const started = performance.now()
let submitting = true
const browsing = (async () => {
  let i = 0
  while (submitting) {
    await Promise.all([
      timed('admin: dashboard summary', () => admin('/dashboard/summary'), 200),
      timed('admin: list page', () => admin(`/tickets?page=${i % 5}&size=20&sort=createdAt,desc`), 200),
      timed('admin: search', () => admin(`/tickets?search=${encodeURIComponent(TAG)}&size=20`), 200),
      timed('admin: filter by status', () => admin('/tickets?status=OPEN&priority=HIGH&size=20'), 200),
    ])
    i++
  }
})()
await pool(TICKETS, submit)
submitting = false
await browsing
const seconds = (performance.now() - started) / 1000

// Open a few of the new tickets the way the detail page does
const page = await timed('admin: list page', () => admin(`/tickets?search=${encodeURIComponent(TAG)}&size=20`), 200)
for (const t of page?.content ?? []) {
  const detail = await timed('admin: ticket detail', () => admin(`/tickets/${t.id}`), 200)
  const attachment = detail?.attachments?.[0]
  if (attachment) {
    await timed('admin: download screenshot', () => admin(`/tickets/${t.id}/attachments/${attachment.id}`), 200)
  }
}

console.log(`Finished in ${seconds.toFixed(1)} s (${(TICKETS / seconds).toFixed(1)} tickets/s)\n`)
const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]
let failed = false
console.log('request                      count    p50    p95    max  failures')
for (const [name, { times, failures }] of Object.entries(results)) {
  const sorted = [...times].sort((a, b) => a - b)
  const f = Object.entries(failures)
  if (f.length) failed = true
  console.log(
    `${name.padEnd(28)} ${String(times.length).padStart(5)} ${pct(sorted, 50).toFixed(0).padStart(5)}ms` +
      ` ${pct(sorted, 95).toFixed(0).padStart(5)}ms ${sorted.at(-1).toFixed(0).padStart(5)}ms  ` +
      (f.length ? f.map(([s, c]) => `${c}x HTTP ${s || 'error'}`).join(', ') : 'none'),
  )
}

// Clean up every ticket this run (or an interrupted earlier run) created
let deleted = 0
for (;;) {
  const found = await (await admin(`/tickets?search=${encodeURIComponent(TAG)}&size=100`)).json()
  const mine = found.content.filter((t) => t.subject.startsWith(TAG))
  if (!mine.length) break
  for (const t of mine) {
    const res = await fetch(`${values.admin}/api/admin/tickets/${t.id}`, { method: 'DELETE', headers: auth })
    if (res.ok) deleted++
    else {
      console.error(`Could not delete ${t.ticketNo}: ${res.status}`)
      process.exit(1)
    }
  }
}
console.log(`\nDeleted ${deleted} load test tickets.`)
process.exit(failed ? 1 : 0)
