# Cloud Support Request Portal

Support ticketing system: customers submit requests, the support team manages them in an admin panel.

## Tech Stack
Java 21, Spring Boot 4.2, PostgreSQL 17, Flyway, Docker Compose, React (Vite) + Material UI

## Run Locally
1. Copy `.env.example` to `.env` and fill in values
2. Start the database: `docker compose up -d`
3. Run the app: `./mvnw spring-boot:run`
4. App runs on http://localhost:8080

## Environment Variables
| Variable | Description |
|---|---|
| POSTGRES_DB | Database name |
| POSTGRES_USER | Database user |
| POSTGRES_PASSWORD | Database password |

## Architecture
_Coming soon_

## API Documentation
_Coming soon (Swagger UI)_
