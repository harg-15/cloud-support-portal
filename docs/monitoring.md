# Monitoring

Prometheus collects numbers from the API and RabbitMQ every 15 seconds and keeps them for 15
days. Grafana draws them on one dashboard and emails the support team when something is wrong.

```
API /actuator/prometheus ─┐
                          ├─> Prometheus (stores) ──> Grafana (dashboard, alert emails)
RabbitMQ :15692 ──────────┘
```

Neither is reachable from the internet. Grafana listens on the machine's own localhost; in
production you reach it through an SSH tunnel. The API answers `/actuator/prometheus` only to
requests from a private network, and the websites' nginx doesn't forward it at all.

## Open it

On a development machine:

```bash
docker compose --profile app --profile monitoring up -d --wait
```

Then open http://localhost:3000 and log in as `admin` with `GRAFANA_ADMIN_PASSWORD` from `.env`.
Go to **Dashboards**, folder **Support Portal**, dashboard **Support Portal**. Prometheus itself
is at http://localhost:9090, for trying queries; you don't need it day to day.

In production Prometheus and Grafana always run with the rest. From your computer:

```bash
ssh -L 3000:localhost:3000 you@server
```

and open http://localhost:3000 while the SSH session is open.

## The dashboard

The top row answers "is everything all right?" at a glance. Green is good.

| Panel | What it means | When to act |
|---|---|---|
| API, RabbitMQ | Prometheus can reach them | Down: see [deployment.md, Logs](deployment.md#4-logs) |
| Requests today | support requests in the last 24 hours | |
| Emails waiting | saved but not sent yet; normally 0 within seconds | stays above 0: the mail server or RabbitMQ has a problem |
| Emails failed | given up after every retry | above 0: fix the cause, then [send them again](deployment.md#5-emails) |
| Response time (p95) | 95% of API requests were faster than this | above 1 s for long |

Below it:

- **Requests received per hour**, by type (Complaint, Purchase order, Requirement).
- **Emails per hour**: `sent`, `retry` (the mail server failed, tried again later), `failed`.
- **Email queues**: messages in RabbitMQ. `email.retry.*` fills while the mail server is down.
- **Emails in the outbox**: unsent emails in the database, by status.
- **Requests per second** by HTTP status, **Response time**, **Slowest endpoints**, and
  **Rate limited (429)**: requests per minute turned away by the rate limits.
- **Support assistant**: replies per hour by outcome (`answered`, `request_draft`,
  `status_check`, `refused`, or `error` and `timeout` when the AI provider failed), how long a
  whole reply takes, and failures.
- **Memory**, **CPU** and **Database connections** of the API.

Pick the time range at the top right (last hour, 24 hours, 7 days...). Hover over a graph to
see the values; click and drag across one to zoom in. The dashboard refreshes every 30 seconds.

The dashboard is a file in the repository (`monitoring/grafana/dashboards/support-portal.json`),
so Grafana doesn't let you save changes made in the browser. To change it, edit it in the
browser, use **Export > Export as JSON**, replace the file and restart Grafana.

## Alerts

Grafana checks these every minute and emails `ALERT_EMAIL` (or `APP_BACKOFFICE_EMAIL` when
that's empty) through the same SMTP server as the portal's emails:

| Alert | Fires when |
|---|---|
| API is down | Prometheus can't reach the API for 2 minutes |
| RabbitMQ is down | the same, for RabbitMQ |
| Emails were given up | any email is FAILED |
| Mail server keeps failing | emails have waited for a retry for 15 minutes |
| Many server errors | more than 5% of API requests fail with a 5xx for 5 minutes |
| Support assistant keeps failing | more than 5 assistant replies failed or timed out in 15 minutes, for 10 minutes |

Each email says what's wrong and where to look. While a problem lasts, the email is repeated
every 4 hours; when it's over, a "resolved" email follows. **Alerting > Alert rules** in Grafana
shows each rule's state. To check that alert emails arrive, open **Alerting > Contact points**
and press **Test** on `support-team`.

To try a real alert on a development machine, stop the API for three minutes:

```bash
docker stop support-portal-api      # "API is down" fires after about 2 minutes
docker start support-portal-api     # a "resolved" email follows
```

## What the API reports

Spring Boot Actuator and Micrometer provide the standard numbers: HTTP requests by endpoint and
status with response-time buckets, JVM memory and CPU, and database connections. The portal adds:

| Metric | Meaning |
|---|---|
| `portal_tickets_received_total{type, priority}` | support requests received |
| `portal_emails_attempts_total{kind, outcome}` | each send attempt: `sent`, `retry` or `failed` |
| `portal_emails_outbox{status}` | emails in the outbox table, counted every 30 seconds |
| `portal_chat_replies_seconds{outcome}` | assistant replies: how many and how long, by outcome |

None of them carries a name, an email address or a ticket's content.

## When something looks wrong

- **Grafana shows "No data" everywhere**: is Prometheus running (`docker compose ps`)? At
  http://localhost:9090/targets both targets should be UP.
- **Target `api` is DOWN**: the API isn't running or is still starting.
- **No alert emails**: press **Test** on the contact point, then look for SMTP errors with
  `docker compose logs grafana`.
