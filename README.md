# Cloud Support Request Portal

CompWeb Solutions' support desk for its cloud customers. A customer fills in one form,
attaches screenshots and gets a ticket number and a confirmation email. The support team
works every request from an internal console and replies by email. The customer can check
the status at any time with the ticket number and their email address.

![The support request form and the admin console](docs/screenshots/customer-form-filled-desktop-light.png)

## What it does

**For customers** (public website, no account)
- Send a support request: contact details, cloud account, request type, priority, subject,
  message, CC addresses and up to 5 PNG or JPG screenshots (10 MB in total).
- Get a ticket number like `CW-20261213-0004` on screen and in a confirmation email.
- Check a request's status and read the team's replies, with the ticket number and email.
  Internal notes are never shown.
- Ask the **AI assistant** (the sparkle button at the bottom right). It walks customers
  through fixes for email, websites, Tally on Cloud, printers, CCTV and more, and when the
  fix doesn't work, gets a request ready for the team. It hides emails, phone numbers and
  passwords before anything reaches the AI, and won't talk about anything except CompWeb
  support. See [docs/assistant.md](docs/assistant.md).
- Works on phones, in light and dark mode, with a keyboard and with screen readers.

**For the support team** (internal website, login required)
- Dashboard with live counts by status and priority, and the latest requests.
- Search, filter, sort and page through every request; open one to see its details and
  screenshots.
- Change the status (Open → In progress → Resolved → Closed), edit the details, add
  internal notes and send replies that are emailed to the customer.
- A history on every ticket: who changed what and when.
- Two roles. **Admins** also manage the team: add people (each gets a temporary password),
  change roles, switch accounts off and reset passwords. **Agents** work tickets only.
  Switching someone off or resetting their password signs them out at once.

**Behind the scenes**
- An email to the support team for every new request.
- Emails are never lost: each is saved with its ticket and sent through RabbitMQ. If the mail
  server is down, it's tried again after 30 seconds, 2 minutes, 10 minutes, 1 hour and 6 hours.
- Rate limits on new requests, status checks and logins.
- HTTPS with automatic certificates, health checks, request ids in the logs, and daily
  backups in production.

| | |
|---|---|
| ![Ticket detail](docs/screenshots/admin-ticket-detail-desktop-light.png) | ![Status page on a phone](docs/screenshots/customer-status-phone-light.png) |
| ![The assistant preparing a request](docs/screenshots/customer-assistant-desktop-light.png) | ![The assistant on a phone, dark mode](docs/screenshots/customer-assistant-phone-dark.png) |

Every screen, at phone, tablet and desktop size in light and dark mode, is in
[docs/ui-design.md](docs/ui-design.md#screenshots).

## Tech stack
| | |
|---|---|
| API | Java 21, Spring Boot 4.2, Spring Security (JWT), Spring Data JPA, Bucket4j |
| Database | PostgreSQL 17, Flyway migrations |
| Email | Thymeleaf templates, an outbox table and RabbitMQ 4.4 for retries |
| Websites | React 19, TypeScript, Vite, Material UI, served by nginx |
| Running it | Docker Compose; Caddy for HTTPS in production; Mailpit catches email in development |
| Tests | JUnit 5 and Testcontainers, Vitest and Testing Library, Playwright and axe |

## Run it (one command)
You only need Docker. No Java or Node on your machine.

1. Copy `.env.example` to `.env` and set at least `POSTGRES_PASSWORD`, `JWT_SECRET`
   (`openssl rand -base64 48`), `ADMIN_PASSWORD` and `RABBITMQ_PASSWORD`.
2. Build and start everything:
   ```bash
   docker compose --profile app up -d --build --wait
   ```
3. Open:

| What | URL |
|---|---|
| Customer website (request form, status page at `/status`) | http://localhost:8081 |
| Admin console (log in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`) | http://localhost:8082 |
| Mailpit (every email the system sends) | http://localhost:8025 |
| RabbitMQ management (email queues; `RABBITMQ_USER` / `RABBITMQ_PASSWORD`) | http://localhost:15672 |
| API and Swagger UI | http://localhost:8080/swagger-ui.html |
| Grafana (with `--profile monitoring`; `admin` / `GRAFANA_ADMIN_PASSWORD`) | http://localhost:3000 |

The first build takes a few minutes; later ones reuse Docker's cache. `--wait` returns once
every container passes its health check. Stop with `docker compose --profile app down`
(add `-v` to delete the database and the uploaded screenshots too).

The admin console and the API listen on `127.0.0.1` only. The customer website's nginx
passes on only `POST /api/tickets` and `POST /api/tickets/status`, so the admin API can't be
reached through the public site.

## Production
```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile app up -d --build --wait
```
This adds Caddy (HTTPS with Let's Encrypt, admin domain limited to the office's IP
addresses), JSON logs, and a backup container. The API refuses to start while a setting is
missing or still an example value, and lists each one.

[docs/deployment.md](docs/deployment.md) covers the server, DNS, every setting, logs,
backups, restoring and updating.

## Development
Run the API from your IDE and the websites with Vite, against a database in Docker:

```bash
docker compose up -d                 # PostgreSQL, RabbitMQ and Mailpit only
./mvnw spring-boot:run               # API on http://localhost:8080
cd frontend/customer && npm install && npm run dev   # http://localhost:5173
cd frontend/admin && npm install && npm run dev      # http://localhost:5174
```

Without `--profile app`, Compose never starts the API container, so it can't clash with the
one you run on port 8080. The admin console can also run with no backend at all, on made-up
data: see mock mode in [frontend/README.md](frontend/README.md).

### Emails
A new request sends a confirmation to the customer (CC addresses copied) and a notification
to the support team (`APP_BACKOFFICE_EMAIL`). A reply from a ticket's **Notes & replies** is
emailed to the customer; an internal note never is. In development, Mailpit catches every
email; read them at http://localhost:8025. The defaults already point at it.

Each email is saved in the database in the same transaction as its ticket or reply, then
queued in RabbitMQ and sent. If the mail server is down, it's retried after 30 s, 2 min,
10 min, 1 h and 6 h, then marked failed and logged. If RabbitMQ is down, emails wait in the
database until it's back. The customer never waits for any of this. Details in
[docs/design.md](docs/design.md#64-email-notifications).

### Monitoring
`docker compose --profile app --profile monitoring up -d --wait` also starts Prometheus and
Grafana. The **Support Portal** dashboard shows requests, emails, queues, response times and
errors, and Grafana emails the support team when the API or RabbitMQ is down, emails fail or
errors pile up. See [docs/monitoring.md](docs/monitoring.md).

### Support assistant
The assistant runs on Ollama on your own machine during development: install Ollama, run
`ollama pull qwen3.5:4b`, and it works with no key. In production set `APP_CHAT_PROVIDER` to
`openai` or `google-genai` with `APP_CHAT_API_KEY` and `APP_CHAT_MODEL`, or keep Ollama on a
server. See [docs/assistant.md](docs/assistant.md).

## Tests
| | Where | Run |
|---|---|---|
| API: unit and integration tests against a real PostgreSQL (Testcontainers) | `src/test` | `./mvnw verify` |
| Websites: components and pages, with axe | `frontend/*/src/test` | `npm test` in each app |
| Browser tests: customers and staff on desktop, Android and iPhone | `e2e/` | see [docs/testing.md](docs/testing.md) |
| Smoke test of the running stack | `scripts/smoke-test.sh` | `ADMIN_EMAIL=… ADMIN_PASSWORD=… scripts/smoke-test.sh` |
| Practice questions for the AI assistant (help, hand-over, off-topic, prompt injection) | `scripts/chat-eval.mjs` | `node scripts/chat-eval.mjs` |
| Load, spike, soak and abuse tests | `scripts/load-test.mjs` | see the top of the file |

Every pull request runs all of it except the load tests in GitHub Actions, and can't be merged
until it passes. [docs/testing.md](docs/testing.md) says what each suite covers and how to
run it.

## Settings
Everything is set in `.env`; [.env.example](.env.example) explains each value.

| Variable | What it is |
|---|---|
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | the database |
| `JWT_SECRET` | signs admin logins; at least 32 characters (`openssl rand -base64 48`). Changing it signs everyone out |
| `JWT_EXPIRY` | how long a login lasts, e.g. `1h` (default) |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | the first admin, created at startup if no user has that email. Further people are added on the Team page |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD` | the SMTP server; empty means Mailpit. For Gmail see [deployment.md](docs/deployment.md#gmail) |
| `MAIL_SMTP_AUTH`, `MAIL_STARTTLS` | `true` for a real SMTP server |
| `APP_MAIL_FROM` | sender of every email |
| `APP_BACKOFFICE_EMAIL` | the support team's address; gets every new request |
| `APP_MAIL_REPLY_TO` | where customers' replies to our emails go; empty means the sender address |
| `APP_MAIL_ENABLED` | `false` turns emails off |
| `APP_MAIL_TIME_ZONE` | time zone for dates in emails (default `Asia/Kolkata`) |
| `APP_MAIL_RETRY_DELAYS` | when to retry a failed email (default `30s,2m,10m,1h,6h`) |
| `RABBITMQ_USER`, `RABBITMQ_PASSWORD` | the email queue; RabbitMQ creates this user on its first start |
| `GRAFANA_ADMIN_PASSWORD`, `ALERT_EMAIL` | Grafana's admin password; where alerts go (default `APP_BACKOFFICE_EMAIL`) |
| `APP_CHAT_ENABLED`, `APP_CHAT_PROVIDER`, `APP_CHAT_MODEL`, `APP_CHAT_API_KEY`, `OLLAMA_BASE_URL` | the AI assistant: on or off, `ollama` / `openai` / `google-genai`, the model, the provider's key, where Ollama runs |
| `APP_RATE_LIMIT_ENABLED` | keep `true`; `false` only for load and browser tests |
| `CUSTOMER_DOMAIN`, `ADMIN_DOMAIN`, `ADMIN_ALLOWED_IPS`, `ACME_EMAIL` | production only: domains, office addresses, Let's Encrypt contact |
| `BACKUP_INTERVAL_HOURS`, `BACKUP_KEEP_DAYS` | production only: backups (defaults 24 and 14) |

## Architecture
```
                      ┌─ Customer website (nginx) ── POST /api/tickets, /api/tickets/status ─┐
Internet ── Caddy ────┤                                                                      ├──► Spring Boot API ──► PostgreSQL
  (HTTPS, production) └─ Admin console (nginx, office IPs only) ── /api/* ────────────────────┘          │
                                                                                          RabbitMQ ◄────┘ email queue
                                                                                              └──► email worker ──► SMTP
```

| Document | What's in it |
|---|---|
| [docs/design.md](docs/design.md) | requirements, data model, business rules, flows, API, validation, security, rate limits |
| [docs/ui-design.md](docs/ui-design.md) | the visual design, accessibility, and screenshots of every page |
| [docs/deployment.md](docs/deployment.md) | running it in production |
| [docs/testing.md](docs/testing.md) | the test suites and how to run them |
| [frontend/README.md](frontend/README.md) | the two websites: mock mode, tests, Docker images, configuration |
| [CHANGELOG.md](CHANGELOG.md) | what each version added |
| Swagger UI | every endpoint, at http://localhost:8080/swagger-ui.html while the API runs (off in production). Log in with `POST /api/auth/login`, click **Authorize** and paste the `accessToken` |

## Project layout
```
src/                 Spring Boot API (Java), Flyway migrations in src/main/resources/db/migration
frontend/customer/   customer website (form and status page)
frontend/admin/      admin console
frontend/screenshots/ screenshots of every page, with an axe check in a real browser
e2e/                 Playwright browser tests
deploy/Caddyfile     HTTPS proxy for production
scripts/             smoke test, load test, backup and restore
docs/                design, UI design, deployment, testing, ER diagram, screenshots
docker-compose.yml   the whole system; docker-compose.prod.yml adds production
```
