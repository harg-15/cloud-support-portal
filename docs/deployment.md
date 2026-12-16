# Deploying to production

The whole system runs with Docker Compose on one Linux server. Production adds
`docker-compose.prod.yml` on top of the development file:

```
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile app up -d --build
```

| | Development | Production |
|---|---|---|
| Entry point | ports 8081 (customer) and 8082 (admin) on the machine | Caddy on 80 and 443, HTTPS only |
| Certificates | none | Let's Encrypt, obtained and renewed by Caddy |
| Admin console | 127.0.0.1 only | its own domain, allowed only from `ADMIN_ALLOWED_IPS` |
| API, database | published on 127.0.0.1 for debugging | not published at all |
| Email | Mailpit | the SMTP server in `.env`, logged in and over STARTTLS |
| RabbitMQ | management UI on 127.0.0.1:15672 | management UI on the server's localhost only, through an SSH tunnel |
| Missing settings | defaults | the API refuses to start and lists them |
| Logs | plain text | one JSON object per line (Elastic Common Schema) |
| Swagger UI | on | off |
| Backups | none | database and screenshots every 24 h, kept 14 days |

## 1. Server

- Linux with Docker Engine and the Compose plugin (Compose 2.24 or newer).
- Two DNS names pointing at the server, e.g. `support.compwebsol.in` (customers) and
  `support-admin.compwebsol.in` (support team).
- Ports 80 and 443 open to the internet. Caddy needs port 80 for the certificate check and to
  send visitors on to HTTPS. Nothing else needs to be open; SSH as usual.

## 2. Settings

Copy `.env.example` to `.env` next to the compose files and fill in every value. The API checks
them at startup with the `prod` profile and refuses to run while any is missing or still says
`changeme` or `example.com`. The error names each one, e.g.

```
Not starting: the prod profile needs these settings (see docs/deployment.md):
  JWT_SECRET: a random secret of at least 32 characters
  MAIL_HOST: the SMTP server (not Mailpit)
```

| Setting | What to put |
|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD` | a database user and a long random password (`openssl rand -hex 24`) |
| `JWT_SECRET` | `openssl rand -base64 48`; changing it signs everyone out |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | the first admin, at least 12 characters. Used only when no user with that email exists |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD` | CompWeb's SMTP server, usually port 587. For Gmail see [Gmail](#gmail) |
| `MAIL_SMTP_AUTH`, `MAIL_STARTTLS` | both `true` |
| `APP_MAIL_FROM` | e.g. `CompWeb Support <no-reply@compwebsol.in>`, without quotes |
| `APP_MAIL_REPLY_TO` | optional; where customers' replies go, usually the support team's address |
| `RABBITMQ_USER`, `RABBITMQ_PASSWORD` | a user other than `guest` and a password of at least 16 characters (`openssl rand -hex 24`). RabbitMQ creates the user on its first start; to change it later, change it in RabbitMQ too, or remove the `rabbitmq` volume (it only holds queued ids, see below) |
| `APP_MAIL_RETRY_DELAYS` | optional; default `30s,2m,10m,1h,6h` |
| `APP_BACKOFFICE_EMAIL` | the support team's address; every new ticket is sent here |
| `GRAFANA_ADMIN_PASSWORD` | Grafana's admin password, at least 16 characters (`openssl rand -hex 24`) |
| `ALERT_EMAIL` | optional; where monitoring alerts go, default `APP_BACKOFFICE_EMAIL` |
| `CUSTOMER_DOMAIN`, `ADMIN_DOMAIN` | the two DNS names from step 1 |
| `ADMIN_ALLOWED_IPS` | the office's public addresses or ranges, space separated, e.g. `203.0.113.10 198.51.100.0/24`. Anyone else gets a 403 page on the admin domain |
| `ACME_EMAIL` | Let's Encrypt writes here if a certificate is about to expire and renewal keeps failing |
| `BACKUP_KEEP_DAYS`, `BACKUP_INTERVAL_HOURS` | optional, default 14 and 24 |

Keep `.env` readable only by the account that runs Docker (`chmod 600 .env`).

## 3. Start

```
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile app up -d --build --wait
```

`--wait` returns once every container reports healthy:

- the API answers `/actuator/health/readiness` (it can reach the database),
- both nginx containers answer `/healthz`,
- Postgres answers `pg_isready`,
- RabbitMQ answers on its port.

Docker restarts a container that stops or keeps failing its health check. On the first start Caddy
gets the certificates, which takes a few seconds; `docker logs support-portal-caddy` shows it.

Then log in to the admin domain with `ADMIN_EMAIL` and `ADMIN_PASSWORD`, change that password on
the account page, and add the rest of the team on the Team page.

## 4. Logs

```
docker compose -f docker-compose.yml -f docker-compose.prod.yml logs -f backend
```

The API writes one JSON line per event. Each API request is one line such as
`POST /api/tickets 201 84ms from 203.0.113.25`, at INFO, WARN for 4xx and ERROR for 5xx. Each line
carries a `requestId`, which nginx creates and the API returns as the `X-Request-Id` header, so a
customer's screenshot of an error can be matched to the log. Request bodies, query strings,
passwords and tokens are never logged. Team changes (added, role changed, switched off, password
reset) and failed logins are logged with who and from where.

Caddy logs every request as JSON too (`logs -f caddy`).

## 5. Emails
Every email is saved in the `email_outbox` table together with its ticket or reply, then sent
through RabbitMQ ([design.md, section 6.4](design.md#64-email-notifications)). If the mail server
is down, each email is tried again after 30 s, 2 min, 10 min, 1 h and 6 h. If RabbitMQ is down,
the emails wait in the database. Nothing needs doing in either case: they go out once the
server is back. The log shows each failed attempt at WARN and a final failure at ERROR.

To see what's waiting or failed:

```
docker compose -f docker-compose.yml -f docker-compose.prod.yml exec postgres \
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c \
  "SELECT status, count(*) FROM email_outbox GROUP BY status"
```

To send the FAILED ones again, e.g. after fixing a wrong SMTP password:

```
... psql ... -c "UPDATE email_outbox SET status = 'PENDING', attempts = 0 WHERE status = 'FAILED'"
```

The relay picks them up within a second.

The RabbitMQ management UI listens only on the server's own localhost. From your computer:

```
ssh -L 15672:localhost:15672 you@server
```

then open http://localhost:15672 and log in with `RABBITMQ_USER` and `RABBITMQ_PASSWORD`. Queues
to look at: `email.send` (waiting to be sent), `email.retry.*` (waiting for a retry) and
`email.failed` (given up).

### Gmail

A Gmail account can send the portal's emails, up to about 500 recipients a day.

1. Create a Gmail account for the portal (not a personal one), e.g. `compweb.support@gmail.com`.
2. Turn on 2-Step Verification in its Google Account, under Security.
3. Create an App Password at https://myaccount.google.com/apppasswords. Google shows it once,
   as four groups of letters; use it without the spaces. If the page says the setting is not
   available, 2-Step Verification isn't on yet, or the account is only a few hours old.
4. In `.env`:

   ```
   MAIL_HOST=smtp.gmail.com
   MAIL_PORT=587
   MAIL_USERNAME=compweb.support@gmail.com
   MAIL_PASSWORD=the App Password
   MAIL_SMTP_AUTH=true
   MAIL_STARTTLS=true
   APP_MAIL_FROM=CompWeb Support <compweb.support@gmail.com>
   APP_MAIL_REPLY_TO=cloudsupport@compwebsol.in
   ```

Gmail sends only as the account's own address, or as one added and verified under Gmail's
Settings, Accounts, "Send mail as". Any other `APP_MAIL_FROM` is replaced with the Gmail address.
If the App Password is deleted or the account's password changes, every send fails with
`535 Authentication failed`; the emails wait and retry as above, so create a new App Password,
restart the API and send the FAILED ones again.

The same settings work on a development machine, in Docker and with `./mvnw spring-boot:run`:
emails go through Gmail while `MAIL_HOST` is in `.env`, and to Mailpit when it's left out. The
browser tests read emails from Mailpit, so comment out `MAIL_HOST` and `MAIL_PORT` before
running them. The backend tests use their own mail settings and ignore these.

## 6. Monitoring
Prometheus and Grafana start with everything else. Grafana listens on the server's localhost
only; from your computer:

```
ssh -L 3000:localhost:3000 you@server
```

then open http://localhost:3000 and log in as `admin` with `GRAFANA_ADMIN_PASSWORD`. Alerts
(API or RabbitMQ down, failed emails, a mail server that keeps failing, many server errors) are
emailed to `ALERT_EMAIL`, or `APP_BACKOFFICE_EMAIL` when that's empty. The dashboard and every
alert are explained in [monitoring.md](monitoring.md).

## 7. Support assistant
Pick the AI provider in `.env` before going live: `APP_CHAT_PROVIDER=openai` or
`google-genai` with `APP_CHAT_API_KEY` and `APP_CHAT_MODEL`, or Ollama on a server with
`OLLAMA_BASE_URL`. The API refuses to start when a cloud provider has no key or model. Then run
the practice questions once against the new provider (see [assistant.md](assistant.md)).
To launch without the assistant, set `APP_CHAT_ENABLED=false`.

## 8. Backups

The `backup` container writes, every `BACKUP_INTERVAL_HOURS`:

- `backups/db-<stamp>.dump`: the whole database (`pg_dump`, custom format)
- `backups/uploads-<stamp>.tar.gz`: every uploaded screenshot

and deletes files older than `BACKUP_KEEP_DAYS`. A backup on the same disk doesn't survive the
disk: copy `backups/` to another machine or to object storage every day, e.g. with `rsync` from
another server or `rclone` from cron. The files are owned by root, because the container writes
them.

Take one now, e.g. before an upgrade:

```
docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm backup once
```

### Restore

```
scripts/restore.sh 20261213-020000
```

It asks for confirmation, stops the API, restores the database and the screenshots from that
backup, and starts the API again. Everything written after the backup is lost. Practise it
once on a test machine, so the first time isn't an emergency.

## 9. Updating

```
git pull
docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm backup once
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile app up -d --build --wait
```

Database changes are Flyway migrations and run by themselves when the API starts. The API
finishes the requests it is handling before it stops (graceful shutdown, up to 20 seconds).
