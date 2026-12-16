# Changelog

## Unreleased

- Emails can go through Gmail: see [deployment.md](docs/deployment.md#gmail). The local Docker
  stack uses the SMTP server from `.env` when `MAIL_HOST` is set, and Mailpit when it's left
  out. An older `.env` with `MAIL_HOST=localhost` needs that line removed.
- `APP_MAIL_REPLY_TO` sends customers' replies to our emails to the support team instead of
  the sender address.
- The production check also requires `MAIL_PORT`.
- Monitoring: Prometheus and Grafana with a Support Portal dashboard (requests, emails, queues,
  response times, errors, memory, database) and five alerts emailed to the support team. See
  [docs/monitoring.md](docs/monitoring.md). `/actuator/prometheus` answers only private networks.
  New settings: `GRAFANA_ADMIN_PASSWORD` (required) and `ALERT_EMAIL`.
- AI support assistant on the customer website: troubleshooting steps from CompWeb's help
  guides first, then a prepared request the customer checks and sends; status questions show
  the status form. Personal details are hidden before reaching the AI, off-topic and
  rule-breaking messages are refused, nothing is stored, and replies are rate limited per
  visitor and site-wide. Grafana shows its replies and alerts when it keeps failing. Works
  with Ollama, OpenAI or Gemini. See
  [docs/assistant.md](docs/assistant.md). New settings: `APP_CHAT_*`, `OLLAMA_BASE_URL`.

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
