#!/usr/bin/env node
// Load and stress tests for the running Docker stack, through the two nginx sites like real users.
//
//   APP_RATE_LIMIT_ENABLED=false docker compose --profile app up -d --build
//   ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/load-test.mjs [scenario] [options]
//
// The rate limits would stop a load test after a few tickets (that's their job), so start the
// stack with them off as above, and start it again normally afterwards.
//
// Scenarios:
//   load    (default) customers submit tickets with a small screenshot while admins page,
//           search and open tickets.        --tickets 300 --concurrency 25
//   spike   the same, much harder.          --tickets 10000 --concurrency 400
//   big     every ticket carries 5 screenshots of almost 10 MB in total.
//                                           --tickets 100 --concurrency 20
//   soak    steady traffic for a while; prints latency per minute to show any slowdown.
//                                           --minutes 15 --concurrency 30
//   abuse   bad requests mixed with good ones. Each bad one must get a 4xx, never a 2xx
//           or a 5xx, and the good ones must keep working.  --tickets 600 --concurrency 50
//
// Every ticket it creates has a subject starting with "[load test]" and a load<n>@example.com
// address. At the end it deletes a few through the Admin API, as an admin would (that only
// hides them: deleting is a soft delete, kept for audits), then removes all of its rows and
// their files for good with `docker compose exec`, so the database and the uploads volume
// end up as they started, and the day's ticket numbering carries on from the last real ticket.
// Meant for a test or local system, not one taking real tickets at the same time.
// POSTGRES_USER and POSTGRES_DB come from the environment, like ADMIN_EMAIL. Emails still
// go to Mailpit. Needs Node 22 or later and Docker, and nothing else.
import { execFileSync } from 'node:child_process'
import { parseArgs } from 'node:util'

const DEFAULTS = {
  load: { tickets: 300, concurrency: 25 },
  spike: { tickets: 10000, concurrency: 400 },
  big: { tickets: 100, concurrency: 20 },
  soak: { minutes: 15, concurrency: 30 },
  abuse: { tickets: 600, concurrency: 50 },
}
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    tickets: { type: 'string' },
    concurrency: { type: 'string' },
    minutes: { type: 'string' },
    customer: { type: 'string', default: 'http://localhost:8081' },
    admin: { type: 'string', default: 'http://localhost:8082' },
  },
})
const SCENARIO = positionals[0] ?? 'load'
if (!DEFAULTS[SCENARIO]) {
  console.error(`Unknown scenario "${SCENARIO}". Use one of: ${Object.keys(DEFAULTS).join(', ')}`)
  process.exit(2)
}
const opt = (name) => Number(values[name] ?? DEFAULTS[SCENARIO][name])
const CONCURRENCY = opt('concurrency')
const { ADMIN_EMAIL, ADMIN_PASSWORD, POSTGRES_USER, POSTGRES_DB } = process.env
if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !POSTGRES_USER || !POSTGRES_DB) {
  console.error('Set ADMIN_EMAIL, ADMIN_PASSWORD, POSTGRES_USER and POSTGRES_DB (all are in .env)')
  process.exit(2)
}

const TAG = '[load test]'
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)
const MB = 1024 * 1024
// A real PNG followed by padding: the server checks the file signature and the size, not the pixels
const padded = (bytes) => Buffer.concat([PNG, Buffer.alloc(Math.max(0, bytes - PNG.length), 7)])
const BIG_FILE = padded(Math.floor((9.9 * MB) / 5))

// --- measuring ---
const results = {}
const perMinute = []
const started = performance.now()

async function timed(name, request, expected) {
  const t0 = performance.now()
  let status = 0
  let body
  try {
    const response = await request()
    status = response.status
    body = response.headers.get('content-type')?.includes('json') ? await response.json() : await response.arrayBuffer()
  } catch {
    status = 0
  }
  const ms = performance.now() - t0
  const ok = typeof expected === 'function' ? expected(status) : status === expected
  const bucket = (results[name] ??= { times: [], statuses: {}, failures: 0 })
  bucket.times.push(ms)
  bucket.statuses[status] = (bucket.statuses[status] ?? 0) + 1
  if (!ok) bucket.failures++
  if (name === 'customer: submit ticket') {
    const minute = Math.floor((performance.now() - started) / 60000)
    ;(perMinute[minute] ??= []).push(ms)
  }
  return ok ? body : undefined
}

// --- requests ---
function ticket(n, changes = {}) {
  return {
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
    ...changes,
  }
}

function post(fields, files = [[PNG, 'image/png', 'screen.png']], rawTicket) {
  const form = new FormData()
  form.append('ticket', new Blob([rawTicket ?? JSON.stringify(fields)], { type: 'application/json' }))
  for (const [bytes, type, name] of files) form.append('files', new Blob([bytes], { type }), name)
  return () => fetch(`${values.customer}/api/tickets`, { method: 'POST', body: form })
}

const submit = (n) => timed('customer: submit ticket', post(ticket(n)), 201)
const submitBig = (n) =>
  timed(
    'customer: submit 5 files, 9.9 MB',
    post(ticket(n), Array.from({ length: 5 }, (_, i) => [BIG_FILE, 'image/png', `big-${i}.png`])),
    201,
  )

const is4xx = (s) => s >= 400 && s < 500
const BAD = [
  ['bad: 6 files', (n) => post(ticket(n), Array.from({ length: 6 }, () => [PNG, 'image/png', 'a.png']))],
  ['bad: 12 MB request', (n) => post(ticket(n), [[padded(12 * MB), 'image/png', 'huge.png']])],
  ['bad: text posing as PNG', (n) => post(ticket(n), [[Buffer.from('hello, not an image'), 'image/png', 'fake.png']])],
  ['bad: GIF file', (n) => post(ticket(n), [[Buffer.from('GIF89a\x01\x00\x01\x00'), 'image/gif', 'a.gif']])],
  ['bad: 5001-char message', (n) => post(ticket(n, { message: 'x'.repeat(5001) }))],
  ['bad: 6 CC emails', (n) => post(ticket(n, { ccEmails: Array.from({ length: 6 }, (_, i) => `cc${i}@example.com`).join(',') }))],
  ['bad: invalid email', (n) => post(ticket(n, { email: 'not-an-email' }))],
  ['bad: missing fields', (n) => post({ subject: `${TAG} incomplete ${n}` })],
  ['bad: broken JSON', (n) => post(null, undefined, `{"subject": "${TAG} ${n}", `)],
  ['bad: wrong priority', (n) => post(ticket(n, { priority: 'URGENT!!' }))],
  ['bad: script in fields', (n) => post(ticket(n, { email: '<script>alert(1)</script>' }))],
  ['bad: no ticket part', () => () => fetch(`${values.customer}/api/tickets`, { method: 'POST', body: new FormData() })],
  ['bad: admin API from public site', () => () => fetch(`${values.customer}/api/admin/tickets`)],
  ['bad: forged admin token', () => () =>
    fetch(`${values.admin}/api/admin/tickets`, { headers: { Authorization: 'Bearer eyJhbGciOiJub25lIn0.e30.' } })],
]
const abuse = (n) => {
  if (n % 2 === 0) return submit(n)
  const [name, make] = BAD[Math.floor(n / 2) % BAD.length]
  return timed(name, make(n), is4xx)
}

// --- running ---
async function pool(count, worker) {
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, count) }, async () => {
      while (next < count) await worker(next++)
    }),
  )
}

async function forMinutes(minutes, worker) {
  const end = performance.now() + minutes * 60000
  let next = 0
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (performance.now() < end) await worker(next++)
    }),
  )
}

async function adminToken() {
  const login = await fetch(`${values.admin}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  })
  if (!login.ok) throw new Error(`Admin login failed: ${login.status}`)
  return (await login.json()).accessToken
}
let token = await adminToken()
const admin = (path, init = {}) =>
  fetch(`${values.admin}/api/admin${path}`, { ...init, headers: { Authorization: `Bearer ${token}` } })

let running = true
const browsing = (async () => {
  let i = 0
  let lastLogin = performance.now()
  while (running) {
    // Log in again now and then, as a long session would
    if (performance.now() - lastLogin > 5 * 60000) {
      token = await adminToken()
      lastLogin = performance.now()
    }
    await Promise.all([
      timed('admin: dashboard summary', () => admin('/dashboard/summary'), 200),
      timed('admin: list page', () => admin(`/tickets?page=${i % 5}&size=20&sort=createdAt,desc`), 200),
      timed('admin: search', () => admin(`/tickets?search=${encodeURIComponent(TAG)}&size=20`), 200),
      timed('admin: filter by status', () => admin('/tickets?status=OPEN&priority=HIGH&size=20'), 200),
    ])
    i++
  }
})()

const what = {
  load: () => pool(opt('tickets'), submit),
  spike: () => pool(opt('tickets'), submit),
  big: () => pool(opt('tickets'), submitBig),
  soak: () => forMinutes(opt('minutes'), submit),
  abuse: () => pool(opt('tickets'), abuse),
}[SCENARIO]
console.log(
  `${SCENARIO}: ${SCENARIO === 'soak' ? `${opt('minutes')} minutes` : `${opt('tickets')} requests`}, ` +
    `${CONCURRENCY} at a time, with admins browsing alongside...`,
)
await what()
running = false
await browsing
const seconds = (performance.now() - started) / 1000

// Open a few of the new tickets the way the detail page does
const page = await timed('admin: list page', () => admin(`/tickets?search=${encodeURIComponent(TAG)}&size=20`), 200)
for (const t of page?.content ?? []) {
  const detail = await timed('admin: ticket detail', () => admin(`/tickets/${t.id}`), 200)
  for (const a of detail?.attachments ?? []) {
    await timed('admin: download screenshot', () => admin(`/tickets/${t.id}/attachments/${a.id}`), 200)
  }
}

// Delete a few through the Admin API, as an admin would; the clean-up at the end removes the rest
token = await adminToken()
const sample = await timed('admin: list page', () => admin(`/tickets?search=${encodeURIComponent(TAG)}&size=20`), 200)
for (const t of (sample?.content ?? []).filter((t) => t.subject.startsWith(TAG))) {
  await timed('admin: delete ticket', () => admin(`/tickets/${t.id}`, { method: 'DELETE' }), 204)
}

// --- report ---
const created = Object.entries(results)
  .filter(([name]) => name.startsWith('customer:'))
  .reduce((sum, [, r]) => sum + (r.statuses[201] ?? 0), 0)
console.log(`Finished in ${seconds.toFixed(1)} s, ${created} tickets created (${(created / seconds).toFixed(1)}/s)\n`)
const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]
let failed = false
console.log('request                              count     p50     p95     max  responses')
for (const [name, { times, statuses, failures }] of Object.entries(results)) {
  const sorted = [...times].sort((a, b) => a - b)
  if (failures) failed = true
  const codes = Object.entries(statuses).map(([s, c]) => `${c}x ${s === '0' ? 'network error' : s}`).join(', ')
  console.log(
    `${name.padEnd(36)} ${String(times.length).padStart(5)} ${pct(sorted, 50).toFixed(0).padStart(6)}ms` +
      ` ${pct(sorted, 95).toFixed(0).padStart(6)}ms ${sorted.at(-1).toFixed(0).padStart(6)}ms  ${codes}` +
      (failures ? `  <-- ${failures} unexpected` : ''),
  )
}
if (SCENARIO === 'soak') {
  console.log('\nSubmit latency by minute (a steady p95 means no slowdown or leak):')
  perMinute.forEach((times, minute) => {
    const sorted = [...times].sort((a, b) => a - b)
    console.log(`  minute ${String(minute + 1).padStart(2)}: ${String(times.length).padStart(6)} tickets, p50 ${pct(sorted, 50).toFixed(0)}ms, p95 ${pct(sorted, 95).toFixed(0)}ms`)
  })
}

// --- clean up every ticket this run (or an interrupted earlier one) created ---
// Remove the rows and their files for good. Only rows this script could have made:
// the [load test] subject and a load<n>@example.com address.
const MINE = `subject LIKE '[load test]%' AND email ~ '^load[0-9]+@example\\.com$'`
const psql = (sql) =>
  execFileSync('docker', ['compose', 'exec', '-T', 'postgres', 'psql', '-U', POSTGRES_USER, '-d', POSTGRES_DB, '-tAq', '-v', 'ON_ERROR_STOP=1', '-c', sql], {
    encoding: 'utf8',
    maxBuffer: 64 * MB,
  }).trim()
const files = psql(`SELECT stored_file_name FROM ticket_attachment WHERE ticket_id IN (SELECT id FROM support_ticket WHERE ${MINE})`)
  .split('\n')
  .filter((name) => /^[\w.-]+$/.test(name))
execFileSync('docker', ['compose', '--profile', 'app', 'exec', '-T', '-w', '/app/uploads', 'backend', 'xargs', 'rm', '-f', '--'], {
  input: files.join('\n'),
})
const purged = psql(`BEGIN;
DELETE FROM email_outbox WHERE ticket_no IN (SELECT ticket_no FROM support_ticket WHERE ${MINE});
DELETE FROM ticket_event WHERE ticket_id IN (SELECT id FROM support_ticket WHERE ${MINE});
DELETE FROM ticket_comment WHERE ticket_id IN (SELECT id FROM support_ticket WHERE ${MINE});
DELETE FROM ticket_attachment WHERE ticket_id IN (SELECT id FROM support_ticket WHERE ${MINE});
WITH gone AS (DELETE FROM support_ticket WHERE ${MINE} RETURNING 1) SELECT count(*) FROM gone;
-- Hand back the ticket numbers the run used, so the next real ticket of the day isn't
-- CW-...-196459. Run this script on a test system: a real ticket created during the
-- clean-up could otherwise get a number that's already taken.
UPDATE ticket_daily_counter c SET last_value = coalesce(
  (SELECT max(substring(ticket_no FROM 13)::int) FROM support_ticket
   WHERE substring(ticket_no FROM 4 FOR 8) = to_char(c.counter_date, 'YYYYMMDD')), 0)
WHERE counter_date >= current_date - 1;
COMMIT;`)
console.log(`Removed ${purged.split('\n').find((l) => /^\d+$/.test(l)) ?? 0} rows and ${files.length} files for good.`)
if (Object.values(results).some((r) => r.statuses[429])) {
  console.log('\nSome requests got 429: the rate limits are on. Start the stack with APP_RATE_LIMIT_ENABLED=false.')
}
console.log(failed ? 'FAILED: see the rows marked above.' : 'PASSED')
process.exit(failed ? 1 : 0)
