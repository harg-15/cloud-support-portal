# Testing

Five suites, from the fastest to the slowest. Every pull request runs the first four in
GitHub Actions (`.github/workflows/ci.yml`). `main` only accepts a pull request once all four
jobs (`build`, `frontend (customer)`, `frontend (admin)`, `docker`) pass.

| Suite | Tests | Runs in | What it proves |
|---|---|---|---|
| API | 159 | about 2 minutes | every rule, endpoint and error, against a real PostgreSQL and RabbitMQ |
| Websites | 74 customer, 96 admin | about 30 seconds each | each page and component behaves and is accessible |
| Smoke test | 1 script | seconds | the built Docker images work together |
| Browser tests | 35 per device, 3 devices | about 5 minutes | a customer and the support team can do everything, on a laptop and on phones |
| Load tests | 5 scenarios | minutes | the system stays correct and fast under heavy and hostile traffic |

## API (`src/test`)
```
./mvnw verify
```
Needs Docker: Testcontainers starts a throwaway PostgreSQL 17 and RabbitMQ 4.4 and runs the
Flyway migrations, so the tests use the same database, schema and queues as production. Emails
go to a fake SMTP server (GreenMail) inside the test, so their content is checked too, and the
tests can stop and start it to play a mail server outage.

| Area | Covered |
|---|---|
| Submitting a ticket | validation of every field, ticket numbers, screenshots (type checked by file signature, size and count limits), CC addresses |
| Admin tickets | list, search, filter, sort, paging, detail, status changes (allowed and refused moves), edits, delete, dashboard counts, downloads |
| Notes and replies | only replies are emailed; closed tickets refuse both |
| Login and tokens | wrong passwords, expired, tampered and outdated tokens, switched-off accounts |
| Team | roles, temporary passwords, password rules, the last admin can't be removed, nobody can lock themselves out |
| History | each change is recorded once, by the right person, in the same transaction |
| Status page | the same answer for a wrong number or a wrong email, no internal notes, deleted tickets hidden |
| Emails | content and CC handling; the mail server down and back (retried and delivered); every attempt failing (FAILED, parked in `email.failed`); a message delivered twice (one email); a message RabbitMQ lost (sent again); a rollback (no emails); RabbitMQ down (emails wait) |
| Rate limits | each limit, `Retry-After`, and that a client can't reset them |
| Production | the startup check, health endpoints, request ids, hidden actuator endpoints |

## Websites (`frontend/customer`, `frontend/admin`)
```
cd frontend/customer && npm ci && npm test
cd frontend/admin && npm ci && npm test
```
Vitest with Testing Library, in jsdom, with no network: the customer tests mock the API
module and the admin tests run against the in-memory mock API. axe runs on every page.
CI also runs `npm run lint` and `npm run build` (which type-checks).

Colour contrast can't be measured in jsdom. `frontend/screenshots/capture.mjs` loads every
page in Chromium at phone, tablet and desktop size, in light and dark mode, saves the
screenshots in `docs/screenshots` and fails on any axe violation (see
[frontend/README.md](../frontend/README.md)).

## Smoke test (`scripts/smoke-test.sh`)
```
docker compose --profile app up -d --build --wait
set -a; . ./.env; set +a; scripts/smoke-test.sh
```
It goes through the two nginx sites the way a person would:
1. submits a ticket with a screenshot,
2. checks that the public site refuses the admin API,
3. logs in and downloads the screenshot,
4. checks both emails,
5. adds a note and a reply, and checks that only the reply is emailed.

## Monitoring check (`scripts/check-monitoring.sh`)
Run by CI once Prometheus and Grafana are up. It checks that Prometheus reaches the API and
RabbitMQ and has the portal's metrics, that neither website serves the metrics, and that Grafana
has the data source, the dashboard and all five alert rules, and asks for a login.

```bash
GRAFANA_ADMIN_PASSWORD=... scripts/check-monitoring.sh
```

## Browser tests (`e2e/`)
Playwright drives real browsers against the running Docker stack: the real API, database,
nginx and Mailpit. Each test runs three times:
- `desktop`: Chrome at 1440×900
- `android`: Pixel 7
- `iphone`: iPhone 13, in WebKit (Safari's engine)

```
APP_RATE_LIMIT_ENABLED=false docker compose --profile app up -d --build --wait
cd e2e
npm ci
npx playwright install --with-deps chromium webkit
set -a; . ../.env; set +a
npx playwright test                    # all three devices
npx playwright test --project desktop  # one device
npx playwright show-report             # after a failure: screenshots and a trace of each step
```

The rate limits are off for this run, because one machine sends far more requests than any
customer could. The API tests cover the limits themselves. Start the stack again normally
afterwards.

WebKit needs Ubuntu, Debian or macOS. On another Linux, run the iPhone tests in Microsoft's
Playwright image:
```
docker run --rm --network host --ipc=host -v "$PWD":/work -w /work/e2e \
  -e ADMIN_EMAIL -e ADMIN_PASSWORD -e E2E_KEEP_DATA=1 \
  mcr.microsoft.com/playwright:v1.66.0-noble npx playwright test --project iphone
cd e2e && npm run cleanup        # the container can't reach Docker to clean up
```

| File | Covered |
|---|---|
| `customer.spec.ts` | a full request with screenshots and a CC and both emails; copying the number; empty and invalid fields; screenshots that are too big, too many or not images; a network failure and a server error keep what was typed; a double tap sends once; dark mode; no sideways scrolling; axe |
| `status.spec.ts` | replies shown and internal notes hidden; input with spaces and mixed case; no replies yet; a wrong email or number; badly shaped input; a deleted ticket; GET refused |
| `admin.spec.ts` | wrong password; returning to the page asked for after logging in; search; a ticket from status change, edit, note and reply (with its email) through its history to delete; a closed ticket is final; an expired session; logging out; no sideways scrolling |
| `team.spec.ts` | a new agent must choose a password first, can work tickets but not manage the team; switching someone off and resetting a password sign them out at once; an admin can't lock themselves out; duplicate emails; renaming yourself and changing your password |
| `security.spec.ts` | what the public site passes on, tokens required, security headers, request ids |

### Test data
Everything the browser tests create is marked: ticket subjects start with `e2e `, and team
members have `e2e.…@compwebsol.in` addresses. `e2e/cleanup.ts` runs before and after every
run and removes it for good:
- the tickets, with their history, notes, replies, attachment rows and screenshot files,
- the test team members,
- their emails in Mailpit.

It also resets the day's ticket counter, so the next real ticket continues from the last
real number. Real data is never touched. Set `E2E_KEEP_DATA=1` to keep a run's data and
look at it. Run the browser tests on a development or test system, not on one taking real
tickets.

## Load tests (`scripts/load-test.mjs`)
```
APP_RATE_LIMIT_ENABLED=false docker compose --profile app up -d --build --wait
set -a; . ./.env; set +a; node scripts/load-test.mjs [load|spike|big|soak|abuse]
```
| Scenario | What it does |
|---|---|
| `load` | customers submit tickets while admins page, search and open them |
| `spike` | the same, much harder (10,000 tickets, 400 at once) |
| `big` | every ticket carries five screenshots, almost 10 MB |
| `soak` | steady traffic for 15 minutes, latency by minute |
| `abuse` | bad requests mixed in: each must get a 4xx, never a 2xx or a 5xx |

It checks every response, prints latency percentiles, and removes everything it created the
same way the browser tests do. It isn't run in CI, because it takes too long for every pull
request; run it before a release or after a change to how tickets are stored.
