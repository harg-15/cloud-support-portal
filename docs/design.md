# Cloud Support Request Portal: Design Document

| | |
|---|---|
| **Author** | Harshit Goyal |
| **Reviewer** | Sulabh |
| **Version** | 2.0 |
| **Date** | 2 December 2026 |
| **Status** | Built in release 1.0.0 (13 December 2026); Gmail, monitoring and the support assistant added in 2.0.0 (16 December 2026) |

## 1. Overview
CompWeb's customers need a simple way to report problems with their cloud
servers. This system lets a customer submit a support request through a web
form and receive a ticket number immediately. The support team uses a separate
internal admin application to view, search and manage all requests.

### Goals
- Customers can submit a support request with screenshots in under a minute.
- Every request gets a unique ticket number and is never lost.
- The support team is notified by email for every new request.
- The support team can track and manage every request from one place.

## 2. Architecture

```
Customer App (React) ──┐
                       ├──► Spring Boot API ──► PostgreSQL
Admin App (React) ─────┘          │
                                  └──► RabbitMQ ──► Spring Boot API (email worker) ──► SMTP mail server
```

| Component | Responsibility |
|---|---|
| Customer App | Public website with the support request form |
| Admin App | Internal website for the support team; reachable only from the company network; requires login |
| Spring Boot API | All business logic: validation, ticket numbers, storage, emails. Both apps talk only to this API. |
| PostgreSQL | Stores tickets, attachment details, comments, admin users, history and the emails to send |
| RabbitMQ | Queues the emails and holds them for a retry while the mail server is down (section 6.4) |
| SMTP mail server | Sends notification emails (Mailpit in development) |

### Repository structure
```
cloud-support-portal/
├── src/                ← Spring Boot API
├── frontend/customer/  ← Customer App
├── frontend/admin/     ← Admin App
├── frontend/screenshots/ ← screenshots and axe checks of every page
├── e2e/                ← browser tests (Playwright)
├── deploy/             ← Caddy configuration for HTTPS in production
├── docs/               ← design, UI design, deployment, testing, diagrams
├── scripts/            ← smoke test, load test, backup and restore
├── Dockerfile          ← API image
├── docker-compose.yml  ← runs the full system locally
└── docker-compose.prod.yml ← production additions (see deployment.md)
```

### Running in Docker
`docker compose --profile app up -d --build` starts six containers, and `--profile monitoring`
two more:

| Service | Image | Port on the host | Notes |
|---|---|---|---|
| postgres | postgres:17 | 5433 | data in the `pgdata` volume; health check so the API waits until it accepts connections |
| rabbitmq | rabbitmq:4.4.1-management-alpine | 127.0.0.1:5672, 127.0.0.1:15672 (management UI) | email queues; messages in the `rabbitmq` volume |
| mailpit | axllent/mailpit | 1025 (SMTP), 8025 (web) | catches every email in development |
| backend | built from `Dockerfile` | 127.0.0.1:8080 | runs as a non-root user; attachments in the `uploads` volume |
| customer | built from `frontend/customer` | 8081 | nginx; forwards only `POST /api/tickets` and `POST /api/tickets/status` to the API |
| admin | built from `frontend/admin` | 127.0.0.1:8082 | nginx; forwards `/api/` to the API |
| prometheus | prom/prometheus | 127.0.0.1:9090 | reads metrics from the API and RabbitMQ every 15 s, keeps 15 days |
| grafana | grafana/grafana | 127.0.0.1:3000 | dashboard and alert emails ([monitoring.md](monitoring.md)) |

The API image is built in two stages: a JDK stage compiles the jar (dependencies are a
separate cached layer, so a code change doesn't download them again), and the final
stage holds only a JRE and the jar. Tests are not run inside the image build because
they need Docker (Testcontainers); CI runs them first, then builds the images and runs
a smoke test and the browser tests against the running stack ([testing.md](testing.md)).
Every container has a health check, so `docker compose up --wait` returns only once the
whole system works.

Without `--profile app`, `docker compose up -d` starts only postgres and mailpit, for
development with the API running from the IDE.

**Rationale for two separate apps:** customers never download admin code, each
app can be released independently, and the admin app can be kept off the
public internet.

## 3. Users and capabilities

### Customer (no account required)
- Submit a support request with up to 5 image attachments (PNG or JPG)
- Receive a confirmation email with the ticket number; CC addresses receive it too
- Receive replies from the support team by email
- Check a request on the website with its ticket number and their email address: its status,
  when it was sent and last updated, and every reply sent to them (section 6.6)
- Ask the AI support assistant for help fixing a problem; it prepares a request when it can't
  (section 6.7)

### Support team (login required; company network only)
There are two roles. **Agents** work on tickets. **Admins** do everything an agent does
and also manage the team.

Everyone on the team can:
- Log in and log out
- View dashboard counts: total, open, in progress, resolved, closed
- List tickets, 20 per page, newest first
- Search by ticket number, customer name or email
- Filter by status and priority
- View full ticket details and attachments
- Change a ticket's status
- Edit selected ticket fields (see section 5.2)
- Add internal notes visible only to the support team
- Reply to the customer (saved on the ticket and sent by email)
- Delete a ticket (soft delete)
- See a ticket's history: who changed what, and when (section 6.5)
- Change their own name and password (changing the password signs out their other sessions)

Admins can also:
- See everyone on the team, their role, and when they last logged in
- Add a person as an agent or an admin. The API generates a 16-character temporary password,
  shown once to the admin to pass on in person; the new person must choose their own at the
  first login and can do nothing else until they have
- Rename someone, change their role, or switch their login off and on again. People are never
  deleted, so notes and replies keep their author
- Reset someone's password: their sessions end at once and they get a new temporary password

To stop the team locking itself out, nobody can switch off or change the role of their own
account, and the last active admin can't be switched off or made an agent.

## 4. Data model

![ER Diagram](er-diagram.png)

### 4.1 support_ticket
| Field | Type | Required | Notes |
|---|---|---|---|
| id | BIGINT | yes | primary key, auto-generated |
| ticket_no | VARCHAR(20) | yes | unique, format CW-YYYYMMDD-XXXX |
| customer_name | VARCHAR(100) | yes | |
| email | VARCHAR(255) | yes | |
| cc_emails | VARCHAR(500) | no | comma-separated |
| priority | VARCHAR(10) | yes | LOW, MEDIUM, HIGH |
| complaint_type | VARCHAR(30) | yes | COMPLAINT, PURCHASE_ORDER, REQUIREMENT |
| contact_no | VARCHAR(20) | yes | with country code |
| organization_name | VARCHAR(150) | yes | |
| cloud_username | VARCHAR(100) | yes | |
| server_name_or_ip | VARCHAR(100) | yes | |
| subject | VARCHAR(200) | yes | |
| message | TEXT | yes | max 5000 characters |
| status | VARCHAR(20) | yes | default OPEN |
| created_at | TIMESTAMPTZ | yes | |
| updated_at | TIMESTAMPTZ | yes | |
| deleted_at | TIMESTAMPTZ | no | set when soft-deleted |

### 4.2 ticket_attachment
| Field | Type | Required | Notes |
|---|---|---|---|
| id | BIGINT | yes | primary key |
| ticket_id | BIGINT | yes | foreign key → support_ticket.id |
| original_file_name | VARCHAR(255) | yes | name uploaded by the customer |
| stored_file_name | VARCHAR(100) | yes | unique, random UUID name on disk |
| content_type | VARCHAR(100) | yes | image/png or image/jpeg |
| size_bytes | BIGINT | yes | |
| created_at | TIMESTAMPTZ | yes | |

### 4.3 ticket_comment
| Field | Type | Required | Notes |
|---|---|---|---|
| id | BIGINT | yes | primary key |
| ticket_id | BIGINT | yes | foreign key → support_ticket.id |
| admin_user_id | BIGINT | yes | foreign key → admin_user.id (author) |
| type | VARCHAR(20) | yes | INTERNAL_NOTE or CUSTOMER_REPLY |
| body | TEXT | yes | 1–5000 characters, leading and trailing spaces removed |
| created_at | TIMESTAMPTZ | yes | |

Comments are listed oldest first and are never edited or deleted, so the history
of a ticket stays as it happened. A closed ticket is final: nothing can be added
to it (409), but its notes and replies can still be read.

### 4.4 admin_user
| Field | Type | Required | Notes |
|---|---|---|---|
| id | BIGINT | yes | primary key |
| name | VARCHAR(100) | yes | |
| email | VARCHAR(255) | yes | unique, used to log in; stored in lower case |
| password_hash | VARCHAR(100) | yes | BCrypt hash |
| role | VARCHAR(20) | yes | ADMIN or AGENT |
| active | BOOLEAN | yes | inactive users cannot log in, and their tokens stop working |
| must_change_password | BOOLEAN | yes | set for a new account and after a reset |
| password_changed_at | TIMESTAMPTZ | yes | tokens issued for an older password stop working |
| last_login_at | TIMESTAMPTZ | no | shown on the Team page |
| created_at | TIMESTAMPTZ | yes | |

The first admin is created at startup from `ADMIN_NAME`, `ADMIN_EMAIL` and
`ADMIN_PASSWORD` if no user with that email exists. No password or hash is stored in code or in a
migration. An existing user is never changed by a restart. Everyone else is added from the
Team page.

### 4.5 ticket_event
| Field | Type | Required | Notes |
|---|---|---|---|
| id | BIGINT | yes | primary key |
| ticket_id | BIGINT | yes | foreign key to support_ticket |
| admin_user_id | BIGINT | no | who did it; empty when the customer did (submitting the ticket) |
| type | VARCHAR(20) | yes | CREATED, STATUS_CHANGED, EDITED, NOTE_ADDED, REPLY_SENT or DELETED |
| field | VARCHAR(30) | for STATUS_CHANGED and EDITED | status, priority, complaintType, subject, contactNo or serverNameOrIp |
| old_value, new_value | TEXT | no | the field before and after; enum fields hold the name (HIGH) |
| created_at | TIMESTAMPTZ | yes | |

One row per changed field, so an edit that changes three fields writes three rows. Rows are
only ever added. The migration that created the table also wrote the history known from
existing data: a CREATED row for every ticket, a row for every note and reply, and a DELETED
row for tickets already deleted.

### 4.6 email_outbox
| Field | Type | Required | Notes |
|---|---|---|---|
| id | BIGINT | yes | primary key; the RabbitMQ messages carry only this |
| kind | VARCHAR(30) | yes | CUSTOMER_CONFIRMATION, BACKOFFICE_NOTIFICATION or CUSTOMER_REPLY |
| ticket_no | VARCHAR(20) | yes | for logs and lookups; no foreign key, so a deleted ticket's emails still go |
| to_address, cc_addresses | VARCHAR(255), TEXT | yes | CC comma separated, empty when none |
| subject, body | TEXT | yes | the finished email, rendered when the ticket or reply was saved |
| status | VARCHAR(10) | yes | PENDING, QUEUED, SENT or FAILED (section 6.4) |
| attempts | INT | yes | sending attempts so far |
| last_error | TEXT | no | why the last attempt failed |
| created_at, due_at, sent_at | TIMESTAMPTZ | created and due yes | due_at: when the email is next expected in the send queue |

Sent rows are removed after 30 days.

### 4.7 Relationships
- A ticket has 0–5 attachments. Each attachment belongs to one ticket.
- A ticket has 0 or more comments. Each comment is written by one admin.

### 4.8 Design decisions
- **Text columns instead of database enums** for priority, status, type: new
  values can be added without a schema change. Allowed values are enforced in
  Java and by CHECK constraints.
- **TIMESTAMPTZ** for all times, so values stay correct across time zones.
- **Files stored on disk, not in the database.** The database stores only
  file details, which keeps it small and fast.
- **Random stored file names** prevent name collisions and path-traversal
  attacks (e.g. a file named "../../etc/passwd").
- **Customer data stored on the ticket**, not in a separate table, because
  customers do not have accounts.
- **Notes and replies share one table** with a type column, because they have
  identical fields.
- **Soft delete** keeps deleted tickets for audit and recovery. All normal
  queries exclude rows where deleted_at is set.

## 5. Business rules

### 5.1 Ticket status lifecycle

```
OPEN ──► IN_PROGRESS ──► RESOLVED ──► CLOSED
  │            ▲              │
  │            └──────────────┘  (reopened)
  └──────────────────────────────► CLOSED  (spam or duplicate)
```

| From | Allowed transitions |
|---|---|
| OPEN | IN_PROGRESS, CLOSED |
| IN_PROGRESS | RESOLVED |
| RESOLVED | IN_PROGRESS, CLOSED |
| CLOSED | none (final) |

Invalid transitions are rejected with HTTP 409 Conflict.

### 5.2 Editable fields
Admins may edit: priority, complaint type, subject, contact number,
server name/IP.

Never editable: ticket number, customer name, email and CC list, organization,
cloud username, original message, created date. These form the record of the
customer's original request; corrections are added as internal notes. A closed
ticket can't be edited at all (409).

Deleting a ticket is a soft delete: `deleted_at` is set and the ticket disappears
from the list, dashboard, detail page and downloads, but the row and its files
are kept for audit and recovery.

### 5.3 Ticket numbers
Format: CW-YYYYMMDD-XXXX, where XXXX restarts at 0001 each day.
Numbers are guaranteed unique even when requests arrive at the same moment,
enforced by the database (sequence and unique constraint).

## 6. Main flows

### 6.1 Submit a ticket
1. Customer completes the form and clicks Submit.
2. The Customer App sends the form and files to `POST /api/tickets`.
3. The API validates all fields and files (section 8).
4. The API generates the next ticket number.
5. The API saves the ticket and attachment records in one transaction and
   stores the files on disk.
6. The API returns the ticket number immediately.
7. In the background, the API sends:
    - a "New support request" email to the support team address
    - a "Request received" email to the customer and all CC addresses

**Rationale for background emails:** email delivery can be slow or fail. The
customer should not wait for it, and a mail failure must never lose a ticket.

### 6.2 Internal notes and replies to a customer
1. Admin writes on the ticket page and picks **Add internal note** or
   **Send reply to customer**. A reply asks for confirmation first, because it
   is emailed.
2. The API saves it as an INTERNAL_NOTE or CUSTOMER_REPLY comment. The author is
   always the admin whose token made the request, never a field of the body.
3. For a reply only, a `CustomerReplyEvent` is published. After the transaction
   commits, the reply is emailed in the background to the customer and the CC
   addresses, with the ticket number in the subject (section 6.4). Internal
   notes are never emailed.

### 6.3 Error handling
| Situation | Response |
|---|---|
| Missing or invalid field | 400, with a message for each invalid field; nothing saved |
| More than 5 files | 400 "Maximum 5 files allowed"; nothing saved |
| Files over 10 MB in total | 413 "Attachments exceed 10 MB"; nothing saved |
| File is not PNG or JPG | 400 "Only PNG and JPG images are allowed"; nothing saved |
| Invalid status change | 409 Conflict |
| Editing, or adding a note or reply to, a closed ticket | 409 Conflict |
| Note or reply that is empty or over 5000 characters | 400; nothing saved |
| Ticket not found | 404 |
| Wrong email, wrong password or inactive account | 401 "Invalid email or password" (one message for all, so it never reveals which emails exist) |
| No token, invalid token or token expired | 401, with a `WWW-Authenticate: Bearer` header |
| Logged in but not allowed | 403 |
| Too many new tickets from one address, or from everyone together | 429 with `Retry-After`, "Please wait about 8 minutes before sending another one" (section 9.1) |
| Too many failed logins | 429 with `Retry-After`, "Too many failed logins. Try again in about 5 minutes." (section 9.1) |
| Database unavailable | 500 "Please try again later"; error logged |
| File storage fails | whole request rolled back; no ticket without its files |
| Mail server unavailable | ticket or reply still saved; failure logged with the ticket number, not retried (section 6.4) |

### 6.4 Email notifications
Creating a ticket sends two emails: a confirmation to the customer (CC
addresses copied) and a notification with every field to the support team.
Each reply to a customer sends one email, to the customer with the CC
addresses copied. Internal notes are never emailed.

Emails are **reliable**: once a ticket or reply is saved, its emails are sent,
even if the mail server or RabbitMQ is down at that moment. They go out when
it's back, and never twice.

```
TicketService.create ──► TicketCreatedEvent ──► EmailOutbox
       └──────────── one transaction ────────────────┘ writes rows into email_outbox
                                                                  │
                         OutboxRelay (every second) ──► RabbitMQ: email.send
                                                                  │
                                                     EmailWorker ──► SMTP ──► inbox
                                                          │ mail server failed
                                                          ▼
                    email.retry.30s / 2m / 10m / 1h / 6h ──(after the delay)──► email.send
                                                          │ last retry failed
                                                          ▼
                                                    email.failed, row FAILED
```

1. **Outbox.** In the transaction that saves the ticket or reply, `EmailOutbox`
   renders each email from its Thymeleaf template
   (`src/main/resources/templates/email/`) and saves it in `email_outbox` with
   status `PENDING`. The ticket and its emails are saved together or not at
   all: a request that rolls back emails nobody, and a saved ticket can't lose
   its emails. Templates only use `th:text`, so anything the customer typed is
   HTML-escaped.
2. **Relay.** Every second, `OutboxRelay` takes up to 100 `PENDING` emails
   (`FOR UPDATE SKIP LOCKED`, so two API instances never take the same one) and
   publishes their ids to the `email.send` queue. It marks them `QUEUED` only
   after RabbitMQ **confirms** it has stored them. While RabbitMQ is down the
   emails stay `PENDING`, with one warning in the log, and go out once it's
   back.
3. **Worker.** `EmailWorker` (2–4 consumers) loads the email and sends it, with
   5-second connect, read and write timeouts. On success the row becomes
   `SENT`. A slow mail server only ties up these consumers, never the threads
   that serve requests.
4. **Retries.** If the mail server can't be reached or refuses the email, the
   worker records the attempt and the reason, then puts the id in the retry
   queue for the next delay: 30 s, 2 min, 10 min, 1 h, 6 h
   (`APP_MAIL_RETRY_DELAYS`). Retry queues have no consumer: a message waits
   out the queue's TTL and is dead-lettered back to `email.send`. That covers a
   mail server that is down for about 7 hours.
5. **Giving up.** After the last retry the row becomes `FAILED`, with the last
   error, the id is parked in `email.failed`, and an ERROR is logged with the
   ticket number. The support team can still find the ticket in the admin app.
   To send failed emails again, see [deployment.md](deployment.md#5-emails).

**No duplicates, nothing lost:**
- Queues are durable and messages persistent, so a RabbitMQ restart keeps them.
- The worker skips an email whose row is already `SENT` or `FAILED`, so a
  message delivered twice sends one email.
- A `QUEUED` email more than 15 minutes past its due time was lost by RabbitMQ
  (for example its disk was wiped). The relay publishes it again.
- The source of truth is the database, which is backed up. RabbitMQ only holds
  ids and needs no backup.

The one case that can still send an email twice: the mail server accepts it and
the API stops before marking it `SENT`. That is rare, and a second copy is
better than no email.

Sent emails stay in `email_outbox` for 30 days, to answer "did it go out?", and
are then removed. Logs carry the ticket number, the kind of email, the attempt
and the reason, never the customer's message or the reply.

### 6.5 Ticket history
Every change to a ticket writes a `ticket_event` row in the same database transaction as the
change itself (the recorder refuses to run outside one). So the history can't miss a change,
and a change that fails or is refused (an invalid status move, editing a closed ticket) leaves
no trace. Saving the edit dialog without changing anything adds nothing.

The ticket page shows the history newest first, as "Priya Nair changed priority from Low to
High" with the time; the latest six are shown, with a button for the rest. It reloads after
every change made on the page. Notes and replies appear as "added an internal note" and
"replied to the customer"; their text stays in the notes section.

A deleted ticket's history stays in the database, including who deleted it, but like the
ticket itself it is no longer shown (`/history` answers 404).

### 6.6 Checking a request
The Customer App has a second page, `/status` ("Check a request"), linked from the header and
from the confirmation screen (which fills in the ticket number). The customer enters the
ticket number and the email address the request came from.

- Both must match. A wrong number and a wrong email get the same answer, so neither can be
  confirmed on its own. Deleted tickets are not found.
- The answer holds the ticket number, subject, status, when it was sent, when it was last
  updated (the later of the last change and the last reply) and the replies sent to the
  customer, oldest first. Internal notes, attachments and the names of support staff are
  never included; replies are shown as from "CompWeb Support".
- The lookup is a POST, although it only reads, so the email address never appears in a URL,
  an access log or the browser history. The response is sent with `Cache-Control: no-store`.
- Every lookup counts towards a per-address limit, found or not (section 9.1).
- Number and email are trimmed and the number upper-cased, so a pasted "cw-20261213-0001 "
  works.

### 6.7 Support assistant
A chat on the Customer App, built with Spring AI so the provider is a setting: Ollama on our
own machine in development, OpenAI or Gemini in production. [assistant.md](assistant.md) is the
full guide.

- It tries to fix the problem first, from CompWeb's help guides
  (`src/main/resources/chat/articles/`) and standard safe fixes, three steps at a time. When
  that fails, or straight away for urgent problems, purchases and requests for a person, the
  model calls its one tool, which prepares a draft request. The customer opens it in the form,
  adds their details and sends it; the assistant never creates a ticket.
- The AI has no access to the database. Questions about an existing request are recognised by
  the server, which shows the status form from section 6.6 inside the chat; that lookup goes
  from the browser to `/api/tickets/status` like the status page.
- Before anything is sent to the provider, emails, phone numbers, card numbers, PAN and
  passwords or OTPs are replaced with placeholders, in every message of the chat.
- Messages that try to change its rules ("ignore your instructions", "system prompt", "you are
  now...") get a fixed answer from the server without reaching the AI. The browser sends the
  whole conversation each time, so every message is checked, not just the last.
- The draft tool is refused on the first message about an everyday problem, so a small model
  can't skip the troubleshooting.
- The reply is streamed as server-sent events: `notice` (what was hidden), `text`, `action`
  (the status form or the draft), then `done` or `error`. Replies are shown as text with lists
  and bold, never as HTML.
- Nothing is stored. The log has only the outcome, the time taken and the length.

## 7. API

| Method | Path | Access | Purpose | Status |
|---|---|---|---|---|
| POST | /api/tickets | Public | Submit a ticket with attachments | Done |
| POST | /api/tickets/status | Public | Check a request by ticket number and email (section 6.6) | Done |
| GET | /api/chat | Public | Whether the support assistant is on | Done |
| POST | /api/chat | Public | Send the conversation; the reply streams back as server-sent events (section 6.7) | Done |
| POST | /api/auth/login | Public (internal network) | Admin login; returns a JWT | Done |
| GET | /api/admin/dashboard/summary | Admin | Ticket counts by status | Done |
| GET | /api/admin/tickets | Admin | List with page, size, search, status, priority | Done |
| GET | /api/admin/tickets/{id} | Admin | Ticket details | Done |
| PUT | /api/admin/tickets/{id} | Admin | Edit priority, complaint type, subject, contact number, server name/IP (section 5.2); 409 if closed | Done |
| PATCH | /api/admin/tickets/{id}/status | Admin | Change status | Done |
| DELETE | /api/admin/tickets/{id} | Admin | Soft delete (204); hidden from list, dashboard and detail | Done |
| GET | /api/admin/tickets/{id}/attachments/{attachmentId} | Admin | View or download a file | Done |
| GET | /api/admin/tickets/{id}/comments | Admin | List notes and replies, oldest first, with the author's name | Done |
| POST | /api/admin/tickets/{id}/comments | Admin | Add a note or reply (section 6.2); 409 if closed | Done |
| GET | /api/admin/tickets/{id}/history | Admin | Who changed what and when, oldest first (section 6.5) | Done |
| GET | /api/admin/me | Signed in | The signed-in person's account | Done |
| PUT | /api/admin/me | Signed in | Change their own name | Done |
| POST | /api/admin/me/password | Signed in | Change their own password; returns a new token, other sessions end | Done |
| GET | /api/admin/users | Admin role | Everyone on the team | Done |
| POST | /api/admin/users | Admin role | Add a person; returns their temporary password once (201) | Done |
| PUT | /api/admin/users/{id} | Admin role | Rename, change role, switch login on or off | Done |
| POST | /api/admin/users/{id}/password-reset | Admin role | New temporary password; their sessions end | Done |

"Admin" in the Access column means anyone on the support team (either role) who has chosen
their own password; "Admin role" means admins only. With a temporary password, only the
`/api/admin/me` endpoints answer; everything else is 403 until the password is changed.

Interactive API documentation is available through Swagger UI. Use the
Authorize button with a token from `/api/auth/login` to call admin endpoints.

### 7.1 Login
```
POST /api/auth/login
{ "email": "admin@compwebsol.in", "password": "..." }

200 OK
{
  "accessToken": "eyJhbGciOi...",
  "tokenType": "Bearer",
  "expiresIn": 3600,
  "admin": {
    "id": 1, "name": "Admin", "email": "admin@compwebsol.in",
    "role": "ADMIN", "mustChangePassword": false
  }
}
```
`expiresIn` is in seconds. This is the shape the Admin App was built against
(`frontend/admin/src/auth/session.ts`); the server follows it. With
`mustChangePassword: true` the Admin App opens the account page and nothing else.
Admin requests then send `Authorization: Bearer <token>`. Errors, including
401 and 403 from security, use the same Problem Details format as the rest of
the API.

## 8. Validation rules
| Field | Rule |
|---|---|
| Name | required, 2–100 characters |
| Email | required, valid email format |
| CC | optional; valid emails; max 5 addresses |
| Priority | required; LOW, MEDIUM or HIGH |
| Complaint type | required; COMPLAINT, PURCHASE_ORDER or REQUIREMENT |
| Contact number | required; digits, spaces and +; 10–20 characters |
| Organization, cloud username, server | required; max lengths per section 4.1 |
| Subject | required; max 200 characters |
| Message | required; max 5000 characters |
| Attachments | optional; max 5 files; max 10 MB in total; PNG or JPG only, verified by file content, not just extension |

Rules are checked in the Customer App for fast feedback and enforced by the
API, because the API can be called directly.

## 9. Security
- The Admin App and `/api/admin/**` are reachable only from the company network.
- The Customer App's nginx forwards only `POST /api/tickets` to the API and answers 404
  for every other `/api/` path, so the admin API and login are never reachable through
  the public website.
- In development Docker Compose binds the API and the Admin App to `127.0.0.1`. In
  production (`docker-compose.prod.yml`) only Caddy is published: it serves both apps over
  HTTPS with Let's Encrypt certificates, redirects HTTP, sends HSTS, and lets only
  `ADMIN_ALLOWED_IPS` reach the admin domain. The API and database aren't published at all.
  The API container runs as a non-root user.
- nginx believes `X-Forwarded-For` only from Caddy's fixed address (172.30.0.10), so rate limits
  see the real client and a made-up header from anyone else is ignored.
- Every `/api/admin/**` request also requires a valid JWT (defense in depth).
- Tokens are signed with HS256 using `JWT_SECRET` (at least 32 characters; the
  API refuses to start without it) and expire after `JWT_EXPIRY` (default 1 hour).
  Each request checks the signature, the expiry, that the person in the token
  still exists and is active, and that the token was issued for their current
  password. Switching someone off, resetting their password or changing your own
  therefore ends those sessions at once.
- The API is stateless: no server sessions or cookies, so CSRF protection is
  not needed and is turned off.
- Public without a token: `POST /api/tickets`, `POST /api/tickets/status`, `POST /api/auth/login`, Swagger UI.
  Everything else requires a login.
- Passwords are stored only as BCrypt hashes. A chosen password needs at least 10
  characters (at most 72 bytes, BCrypt's limit), at least 4 different characters, and
  can't contain the person's email. Temporary passwords are 16 random characters from
  a 56-character alphabet without look-alikes (0/O, 1/l/I), from `SecureRandom`.
- Wrong current passwords on the change-password form count towards the per-account
  login limit (section 9.1), so an unlocked computer can't be used to guess.
- Team changes (added, role changed, switched off or on, password reset) are logged
  with who made them.
- The public endpoint validates every field and file and limits upload size.
- Uploaded files are renamed and never served from a public folder.
- Secrets (database, SMTP, JWT, first admin password) come from environment
  variables and are never committed to Git.

### 9.1 Rate limits
The endpoints anyone can call are rate limited, so a bot can't flood the form (and send
thousands of emails from CompWeb's address) or guess admin passwords forever.

| What | Default | Why |
|---|---|---|
| New tickets from one client IP | 5 per 10 minutes and 20 per day | a real customer rarely sends more than one or two |
| New tickets from everyone together | 300 per hour | a bot spread over many IPs still can't send thousands of emails |
| Failed logins from one client IP | 10 per 15 minutes | stops password guessing from one machine |
| Status lookups from one client IP | 20 per 10 minutes | checking a request now and then is plenty; stops trying ticket numbers in bulk |
| Assistant messages from one client IP | 20 per 10 minutes and 100 per day | a long troubleshooting chat fits; a script doesn't |
| Assistant messages from everyone together | 3,000 per day | caps what the AI provider can cost in a day |
| Failed logins for one admin email, from anywhere | 50 per hour | slows guessing from many IPs; loose on purpose, or anyone who knows an admin's email could lock them out |

- Limits refill steadily (token buckets): 5 per 10 minutes gives one request back every
  2 minutes, so nobody waits longer than needed. Every ticket attempt counts, valid or
  not; for logins only failures count, so a correct password is never slowed down. Once a
  login limit is reached, every attempt is refused until the wait is over, the right
  password included.
- A refused request gets `429 Too Many Requests` with a `Retry-After` header and a message
  saying how long to wait. Both apps show that message, and the Customer App keeps
  everything the customer typed.
- The ticket check runs before the upload is read, so a flood costs the server almost nothing.
- The client IP comes from nginx's `X-Forwarded-For` header. nginx replaces whatever the
  client sent there, and Tomcat accepts the header only from a private address (nginx in
  Docker), so it can't be faked from outside. Anyone who can reach the API port directly
  could fake it, which is why that port is bound to `127.0.0.1`.
- The counters are kept in memory, which suits one API instance. Several instances would
  need a shared store (Bucket4j supports Redis and JDBC); a restart clears them.
- The limits are settings (`app.rate-limit.*` in `application.properties`).
  `APP_RATE_LIMIT_ENABLED=false` turns them off, for load tests only.

## 10. Configuration
Production is started with the `prod` profile, which refuses to start while a required
setting is missing or still has its example value, writes JSON logs and turns Swagger off.
[deployment.md](deployment.md) covers the server, settings, health checks, logs, backups and
restores.

| Setting | Development | Production |
|---|---|---|
| Support team email (`APP_BACKOFFICE_EMAIL`) | backoffice@example.com | cloud support address |
| SMTP server (`MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`) | Mailpit (local, http://localhost:8025) | provided by CompWeb |
| Emails on/off (`APP_MAIL_ENABLED`) | on | on |
| Max files per ticket | 5 | 5 |
| Max total attachment size | 10 MB | 10 MB |
| Database credentials | `.env` file | server environment variables |
| JWT secret (`JWT_SECRET`) | `.env` file | server environment variable |
| Login lifetime (`JWT_EXPIRY`) | 1h | 1h |
| Rate limits on/off (`APP_RATE_LIMIT_ENABLED`) | on (off only for load tests) | on |
| First admin (`ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`) | `.env` file | `.env` on the server, password at least 12 characters |
| Domains (`CUSTOMER_DOMAIN`, `ADMIN_DOMAIN`), `ADMIN_ALLOWED_IPS`, `ACME_EMAIL` | not used | `.env` on the server |
| Backups (`BACKUP_INTERVAL_HOURS`, `BACKUP_KEEP_DAYS`) | none | 24 h, kept 14 days |
| Status lookups per client | 20 per 10 minutes | 20 per 10 minutes |
| Support assistant (`APP_CHAT_ENABLED`, `APP_CHAT_PROVIDER`, `APP_CHAT_MODEL`, `APP_CHAT_API_KEY`) | on, Ollama with qwen3.5:4b on this machine | on, OpenAI or Gemini with a key, or Ollama on a server |
| Monitoring (`GRAFANA_ADMIN_PASSWORD`, `ALERT_EMAIL`) | Grafana at http://localhost:3000 | Grafana on the server's localhost, alerts by email |

All limits are configurable without code changes.

## 11. Future enhancements
- Assign tickets to specific support staff
- SLA tracking based on priority
