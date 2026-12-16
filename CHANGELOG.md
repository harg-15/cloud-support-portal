# Changelog

## 2.0.0 (16 December 2026)

The final version: an AI support assistant for customers, real email through Gmail, and
monitoring with Grafana.

### Support assistant
- A chat on the customer website (the sparkle button). It walks customers through fixes for
  email, websites, Tally on Cloud, printers, CCTV and more, three steps at a time, and when
  that doesn't work, prepares a request that fills in the form. Questions about an existing
  request open the status check inside the chat (#28).
- Emails, phone numbers, card numbers, PAN and passwords are hidden before anything reaches
  the AI. It has no access to tickets, answers only CompWeb support questions, and refuses
  attempts to change its rules on the server. Nothing is stored (#28).
- Works with Ollama on your own machine, OpenAI or Gemini, chosen in `.env`. Rate limited per
  visitor and site-wide. See [docs/assistant.md](docs/assistant.md) (#28).

### Monitoring
- Prometheus and Grafana with a Support Portal dashboard: requests, emails, queues, response
  times, errors, memory, database and the assistant. Six alerts are emailed to the support
  team. See [docs/monitoring.md](docs/monitoring.md) (#27, #28).
- `/actuator/prometheus` answers only private networks (#27).

### Email
- Emails can go through Gmail, see [deployment.md](docs/deployment.md#gmail). The local Docker
  stack uses the SMTP server from `.env` when `MAIL_HOST` is set, and Mailpit when it's left
  out (#26).
- `APP_MAIL_REPLY_TO` sends customers' replies to our emails to the support team instead of
  the sender address (#26).

### Websites
- Light and dark mode follow the browser or system setting on both websites; the theme
  button is gone (#28).

### Upgrading from 1.0.0
- Add `GRAFANA_ADMIN_PASSWORD` to `.env`; production needs at least 16 characters.
- Choose the assistant's provider (`APP_CHAT_PROVIDER`, `APP_CHAT_MODEL`, `APP_CHAT_API_KEY`)
  or turn it off with `APP_CHAT_ENABLED=false`. Production won't start with a cloud provider
  and no key.
- The production check also requires `MAIL_PORT`.
- An older `.env` with `MAIL_HOST=localhost` needs that line removed.

## 1.0.0 (13 December 2026)

The first release. Everything in the design document is built, tested on desktop and
phones, and ready to deploy.

### Customers
- Support request form with contact details, cloud account, request type, priority, CC
  addresses and up to 5 screenshots (10 MB). Errors are explained next to each field, and a
  failed send keeps everything typed (#1, #2, #15).
- Ticket numbers like `CW-20261213-0004`, shown on screen with a copy button and emailed
  with a confirmation (#9).
- A status page: the ticket number and email show the status and the team's replies, never
  the internal notes (#21).
- Light and dark mode, phone to desktop, keyboard and screen reader friendly, checked with
  axe (#5, #15).

### Support team
- Login with JWT; sessions expire and say so (#8).
- Dashboard with live counts and the latest requests; ticket list with search, filters,
  sorting and paging, refreshed every 10 seconds (#3, #7, #11).
- Ticket detail with screenshots, status changes, edits and delete (#7, #12).
- Internal notes, and replies emailed to the customer (#14).
- Ticket history: who changed what and when (#20).
- Team management with Admin and Agent roles, temporary passwords, switching people off,
  password resets; each signs the person out at once (#19).

### Running it
- The whole system with one command in Docker Compose, with Mailpit for email (#10).
- Reliable email: each email is saved with its ticket and sent through RabbitMQ, retried for
  about 7 hours while the mail server is down, and never sent twice (#24).
- Rate limits on new requests, status checks and failed logins (#18).
- Production setup: HTTPS through Caddy with an office-only admin domain, a startup check for
  missing settings, health checks, JSON logs with request ids, daily backups and a restore
  script (#22).

### Tests
- 159 API tests against a real PostgreSQL and RabbitMQ, 170 website tests, a smoke test of the Docker
  stack, and load, spike, soak and abuse tests (#10, #13, #16).
- Browser tests for customers and staff on desktop, Android and iPhone, run in CI on every
  pull request (#23).
