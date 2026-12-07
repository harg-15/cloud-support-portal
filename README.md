# Cloud Support Request Portal

Support ticketing system: customers submit requests, the support team manages them in an admin panel.

## Tech Stack
Java 21, Spring Boot 4.2, PostgreSQL 17, Flyway, Docker Compose, React (Vite) + Material UI

## Run Locally
1. Copy `.env.example` to `.env` and fill in values
2. Start the database: `docker compose up -d`
3. Run the app: `./mvnw spring-boot:run`
4. App runs on http://localhost:8080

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

## Architecture
_Coming soon_

## API Documentation
_Coming soon (Swagger UI)_
