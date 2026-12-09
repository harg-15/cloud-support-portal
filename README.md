# Cloud Support Request Portal

Support ticketing system: customers submit requests, the support team manages them in an admin panel.

## Tech Stack
Java 21, Spring Boot 4.2, PostgreSQL 17, Flyway, Docker Compose, React (Vite) + Material UI

## Run Locally
1. Copy `.env.example` to `.env` and fill in values
2. Start the database and the mail catcher: `docker compose up -d`
3. Run the app: `./mvnw spring-boot:run`
4. App runs on http://localhost:8080

### Emails
Every new ticket sends a confirmation to the customer (CC addresses copied) and a notification to the support team (`APP_BACKOFFICE_EMAIL`). Locally, `docker compose up -d` also starts [Mailpit](https://mailpit.axllent.org/), which catches every email instead of delivering it. Open http://localhost:8025 to read them.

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
_Coming soon_

## API Documentation
_Coming soon (Swagger UI)_
