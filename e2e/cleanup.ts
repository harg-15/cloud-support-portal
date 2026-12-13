import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { MAILPIT_URL } from './playwright.config.ts'

// Everything the tests create is marked, so it can be removed for good and nothing real is touched:
//   tickets      subject starting with "e2e "
//   team members email e2e.<something>@compwebsol.in
//   emails       sent to or about those
// Set E2E_KEEP_DATA=1 to look at what a run left behind.

const ROOT = new URL('..', import.meta.url).pathname
const TICKETS = `subject LIKE 'e2e %'`
const PEOPLE = `email LIKE 'e2e.%@compwebsol.in'`

function env(name: string) {
  if (process.env[name]) return process.env[name]!
  const line = readFileSync(`${ROOT}.env`, 'utf8').split('\n').find((l) => l.startsWith(`${name}=`))
  if (!line) throw new Error(`${name} is not in .env`)
  return line.slice(name.length + 1).trim()
}

function compose(args: string[], input?: string) {
  return execFileSync('docker', ['compose', '--project-directory', ROOT, '--profile', 'app', ...args], {
    encoding: 'utf8',
    input,
  }).trim()
}

const psql = (sql: string) =>
  compose(['exec', '-T', 'postgres', 'psql', '-U', env('POSTGRES_USER'), '-d', env('POSTGRES_DB'), '-tAq', '-v', 'ON_ERROR_STOP=1', '-c', sql])

export default async function cleanup() {
  if (process.env.E2E_KEEP_DATA) return

  const files = psql(`SELECT stored_file_name FROM ticket_attachment WHERE ticket_id IN (SELECT id FROM support_ticket WHERE ${TICKETS})`)
    .split('\n')
    .filter((name) => /^[\w.-]+$/.test(name))
  if (files.length) compose(['exec', '-T', '-w', '/app/uploads', 'backend', 'xargs', 'rm', '-f', '--'], files.join('\n'))

  psql(`BEGIN;
DELETE FROM email_outbox WHERE ticket_no IN (SELECT ticket_no FROM support_ticket WHERE ${TICKETS});
DELETE FROM ticket_event WHERE ticket_id IN (SELECT id FROM support_ticket WHERE ${TICKETS})
  OR admin_user_id IN (SELECT id FROM admin_user WHERE ${PEOPLE});
DELETE FROM ticket_comment WHERE ticket_id IN (SELECT id FROM support_ticket WHERE ${TICKETS});
DELETE FROM ticket_attachment WHERE ticket_id IN (SELECT id FROM support_ticket WHERE ${TICKETS});
DELETE FROM support_ticket WHERE ${TICKETS};
DELETE FROM admin_user WHERE ${PEOPLE};
-- Hand back the ticket numbers the run used, so the next real ticket of the day continues
-- from the last real one. Run the tests on a test system, not next to real customers.
UPDATE ticket_daily_counter c SET last_value = coalesce(
  (SELECT max(substring(ticket_no FROM 13)::int) FROM support_ticket
   WHERE substring(ticket_no FROM 4 FOR 8) = to_char(c.counter_date, 'YYYYMMDD')), 0)
WHERE counter_date >= current_date - 1;
COMMIT;`)

  // Emails to the test customers and team members, and the back-office copies about their tickets
  for (const query of ['e2e.', 'subject:"e2e "']) {
    const response = await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(query)}&limit=1000`)
    if (!response.ok) continue
    const { messages } = (await response.json()) as { messages: { ID: string }[] }
    if (messages.length) {
      await fetch(`${MAILPIT_URL}/api/v1/messages`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ IDs: messages.map((m) => m.ID) }),
      })
    }
  }
}
