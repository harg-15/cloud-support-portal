# Cloud Support Request Portal

Support ticketing system: customers submit requests, the support team manages them in an admin panel.

## Tech Stack
Java 21, Spring Boot 4.2, PostgreSQL 17, Flyway, Docker Compose, React (Vite) + Material UI

## Run Everything with Docker (one command)
You only need Docker; no Java or Node on your machine.

1. Copy `.env.example` to `.env` and set at least `POSTGRES_PASSWORD`, `JWT_SECRET` (`openssl rand -base64 48`) and `ADMIN_PASSWORD`
2. Build and start the whole system:
   ```bash
   docker compose --profile app up -d --build
   ```
3. Open:

| What | URL |
|---|---|
| Customer App (support request form) | http://localhost:8081 |
| Admin App (log in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`) | http://localhost:8082 |
| Mailpit (every email the system sends) | http://localhost:8025 |
| API + Swagger UI | http://localhost:8080/swagger-ui.html |

The first build takes a few minutes (Maven and npm download their dependencies); later builds reuse Docker's cache. Stop with `docker compose --profile app down` (add `-v` to also delete the database and uploaded files).

The Admin App and the API are bound to `127.0.0.1`, so other machines on the network can't reach them. The Customer App's nginx forwards only `POST /api/tickets` to the API, so the admin API is never reachable through the public site.

## Run Locally for Development
1. Copy `.env.example` to `.env` and fill in values
2. Start only the database and the mail catcher: `docker compose up -d`
3. Run the app: `./mvnw spring-boot:run` (or from IntelliJ)
4. App runs on http://localhost:8080

`docker compose up -d` without `--profile app` never starts the API container, so it can't clash with the API you run from IntelliJ on port 8080.

### Emails
Every new ticket sends a confirmation to the customer (CC addresses copied) and a notification to the support team (`APP_BACKOFFICE_EMAIL`). Every reply an admin sends from a ticket's **Notes & replies** section is emailed to the customer, with the CC addresses copied. Internal notes are never emailed. Locally, `docker compose up -d` also starts [Mailpit](https://mailpit.axllent.org/), which catches every email instead of delivering it. Open http://localhost:8025 to read them.

The defaults already point at Mailpit (`localhost:1025`), so no mail settings are needed for local work. Set `APP_MAIL_ENABLED=false` to turn emails off. Tickets are saved either way, and a mail failure never fails the request.

### Frontend
The Customer App (support request form) and the Admin App (support team console) are separate React apps in `frontend/`. With the backend running, start each one in its own terminal from the repository root:

```bash
cd frontend/customer && npm install && npm run dev   # http://localhost:5173
cd frontend/admin && npm install && npm run dev      # http://localhost:5174
```

The Admin App uses the real backend, so log in with the `ADMIN_EMAIL` / `ADMIN_PASSWORD` from your `.env`. To demo it without the backend, turn on mock mode; see [frontend/README.md](frontend/README.md) for mock mode, tests, Docker images and configuration.

## Environment Variables
| Variable | Description |
|---|---|
| POSTGRES_DB | Database name |
| POSTGRES_USER | Database user |
| POSTGRES_PASSWORD | Database password |
| JWT_SECRET | Signs admin login tokens; at least 32 characters (`openssl rand -base64 48`). The API won't start without it. |
| JWT_EXPIRY | How long a login lasts, e.g. `1h` (default) |
| ADMIN_NAME | First admin's display name |
| ADMIN_EMAIL | First admin's login email; the account is created on startup if missing |
| ADMIN_PASSWORD | Its password; stored only as a BCrypt hash |
| MAIL_HOST, MAIL_PORT | SMTP server; defaults `localhost` / `1025` (Mailpit) |
| MAIL_USERNAME, MAIL_PASSWORD | SMTP login; empty for Mailpit |
| MAIL_SMTP_AUTH, MAIL_STARTTLS | `true` for a real SMTP server (usually port 587); `false` for Mailpit |
| APP_MAIL_FROM | Sender of every email, e.g. `CompWeb Support <no-reply@compwebsol.in>` |
| APP_BACKOFFICE_EMAIL | Support team address that receives every new ticket |
| APP_MAIL_ENABLED | `false` turns emails off (default `true`) |
| APP_MAIL_TIME_ZONE | Time zone for dates in emails (default `Asia/Kolkata`) |

## Architecture
```
Customer App (nginx :8081) ── POST /api/tickets only ──┐
                                                       ├──► Spring Boot API (:8080) ──► PostgreSQL
Admin App (nginx :8082, this machine only) ── /api/* ──┘           │
                                                                   └──► SMTP (Mailpit in development)
```
Full design: [docs/design.md](docs/design.md).

## API Documentation
Swagger UI at http://localhost:8080/swagger-ui.html while the API is running. For admin endpoints, log in with `POST /api/auth/login`, then click **Authorize** and paste the `accessToken`.

## CI
Every pull request runs three jobs (`.github/workflows/ci.yml`):
1. **build**: backend tests (`./mvnw verify`, with Testcontainers)
2. **frontend**: lint, tests and build for both apps
3. **docker**: builds all images, starts the full stack and runs [`scripts/smoke-test.sh`](scripts/smoke-test.sh), which submits a ticket with a screenshot through the Customer App, logs in through the Admin App, downloads the screenshot, checks both emails in Mailpit, then adds a note and a reply and checks that only the reply is emailed
