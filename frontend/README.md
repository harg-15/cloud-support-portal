# Frontend

Two separate React apps talk to the Spring Boot backend:

| App | Folder | Dev port | Who uses it |
|---|---|---|---|
| Customer App | `customer/` | 5173 | Customers submitting a support request. Public, no login. |
| Admin App | `admin/` | 5174 | The support team. Login required, company network only. |

Both use Vite, React, Material UI and Axios. The Admin App also uses React Router and the MUI DataGrid. Each app has its own `package.json`, so install and run them separately.

## Customer App

A single page with the support request form. It checks every field in the browser before sending: name, email, up to 5 CC addresses, phone number, cloud account details, request type, priority, subject and message. You can attach up to 5 PNG or JPG screenshots, 10 MB in total, and preview them before submitting. On success the customer sees their ticket number. If the server rejects a field, the message appears under that field.

![Customer form](docs/screenshots/customer-form.png)

## Admin App

- **Login.** If the session expires, you're sent back here with a message, and after logging in you return to the page you were on.
- **Dashboard.** Ticket counts by status and the five newest tickets. Clicking a count opens the list filtered to that status.
- **Support Requests.** Search by ticket ID, name or email, filter by status and priority, and sort and page on the server. Filters, sorting and the page number live in the URL, so a refresh or a shared link shows the same view.
- **Ticket detail.** Customer and cloud account details, the message, and screenshots with a full-size preview and download. The status can only move to the statuses the backend allows next, and every change asks for confirmation.

| | |
|---|---|
| ![Login](docs/screenshots/admin-login.png) | ![Dashboard](docs/screenshots/admin-dashboard.png) |
| ![Support Requests](docs/screenshots/admin-tickets.png) | ![Ticket detail](docs/screenshots/admin-ticket-detail.png) |

## Running in development

You need Node 22 and npm.

Start the backend first (see the [root README](../README.md#run-locally)). It runs on http://localhost:8080. Then, in a separate terminal for each app:

```bash
cd frontend/customer
npm install
npm run dev        # http://localhost:5173
```

```bash
cd frontend/admin
npm install
npm run dev        # http://localhost:5174
```

The Vite dev server forwards every `/api` request to `http://localhost:8080`, so the browser only talks to one origin and CORS doesn't come into it.

### Mock mode (Admin App)

By default the Admin App talks to the real backend (`VITE_USE_MOCKS=false` in `admin/.env.development`). To demo it without the backend, create `admin/.env.development.local` (git ignores this file) with `VITE_USE_MOCKS=true` and restart `npm run dev`. Every admin endpoint is then answered from an in-memory copy in `src/api/mock.js`. It has 60 sample tickets with screenshots, and every name, company and email in it is made up. Log in with:

- Email: `admin@compwebsol.in`
- Password: `admin123`

A **MOCK DATA** tag in the top bar shows when mock mode is on. Status changes and the 409 for an invalid change behave like the real API, and the data resets when you reload the page.

Mock mode only works with `npm run dev`. A production build never includes the mock code or the demo login, even if `VITE_USE_MOCKS` is set.

## Environment variables

Vite reads these at build/dev time from `.env.*` files in the app folder.

| Variable | App | Default | What it does |
|---|---|---|---|
| `VITE_USE_MOCKS` | admin | `false` in `.env.development` | Use the in-memory mock API instead of the backend. Dev only. |
| `VITE_MOCK_SESSION_SECONDS` | admin | `3600` | How long a mock login lasts. Set it low (e.g. `60`) to try the "session expired" flow. |

The Customer App needs no variables. Neither app holds any secrets: everything in a frontend build ends up in the browser.

## Tests, lint and build

Run these from `frontend/customer` or `frontend/admin`:

```bash
npm run lint             # ESLint
npm run test             # Vitest in watch mode
npm run test -- --run    # Vitest once, as CI runs it
npm run build            # production build in dist/
npm run preview          # serve dist/ locally
```

The tests use Vitest and React Testing Library and make no real network calls. The customer tests replace `src/api/tickets.js` with a mock. The admin tests run against the mock API, with its delay turned off. They plug in the mock adapter themselves, and `vite.config.js` fixes `VITE_USE_MOCKS` for test runs, so your local `.env` files never change the results.

CI (`.github/workflows/ci.yml`) runs `npm ci`, lint, tests and build for both apps on every pull request and every push to `main`.

## Docker

Each app has a two-stage `Dockerfile`. Node 22 builds the app, then nginx serves the `dist/` folder.

```bash
docker build -t support-customer frontend/customer
docker build -t support-admin frontend/admin
```

What nginx does in both images:

- Serves the app and falls back to `index.html`, so deep links such as `/tickets/42` work.
- Proxies `/api/` to `http://backend:8080`, where `backend` is the Compose service name of the Spring Boot app. The name is resolved per request, so nginx starts even before the backend is up.
- Caches hashed files under `/assets/` for a year and never caches `index.html`.
- Sends a Content-Security-Policy plus `X-Content-Type-Options`, `X-Frame-Options` and `Referrer-Policy` headers.
- Customer image: allows uploads up to 11 MB (`client_max_body_size 11m`), matching the backend limit.
- Admin image: also sends `X-Robots-Tag: noindex` and serves a `robots.txt` that disallows everything.

The admin image must still sit behind the company firewall or VPN ([design doc, section 9](../docs/design.md#9-security)). The nginx headers are an extra layer, not a replacement for that.

## Admin sessions and sessionStorage

After login the Admin App keeps the JWT, its expiry time and the admin's name in `sessionStorage`. Every API call sends the JWT as a `Bearer` header.

Why `sessionStorage`:

- The session survives a page refresh, but closing the tab ends it. That suits a shared support desk better than `localStorage`, which would keep the admin logged in after the browser is closed.
- The backend issues a plain bearer token, so the frontend has to hold it somewhere. An `httpOnly` cookie would hide it from JavaScript entirely, but that needs backend changes: a cookie-based login, CSRF protection and a logout endpoint.

The cost: any script running on the page could read the token. So:

- The CSP only allows scripts from the app's own origin, with no inline scripts and no third-party scripts.
- React escapes everything it renders, and the app never injects raw HTML.
- The app uses the token's expiry. When it passes, or any admin call returns 401, the session is cleared and you're sent to the login page.
- The Admin App is only reachable from the company network.

Each tab has its own session, so opening the Admin App in a new tab means logging in again. Moving to `httpOnly` cookies is worth doing if the Admin App is ever exposed outside the company network.

## Docker Compose example

`docker-compose.yml` doesn't build the backend as an image yet, so the frontend services aren't in it. Once the backend has a service named `backend`, these can be added under `services:`:

```yaml
# services:
#   backend:
#     build: .
#     env_file: .env
#     depends_on:
#       - postgres
#
#   customer:
#     build: ./frontend/customer
#     ports:
#       - "8081:80"          # public support form
#     depends_on:
#       - backend
#
#   admin:
#     build: ./frontend/admin
#     ports:
#       - "127.0.0.1:8082:80" # only reachable from this machine; put it behind the VPN in production
#     depends_on:
#       - backend
```

Both frontends proxy `/api/` to `http://backend:8080`, so the backend service must be named `backend` and listen on 8080.
