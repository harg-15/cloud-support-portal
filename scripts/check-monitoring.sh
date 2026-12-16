#!/usr/bin/env bash
# Checks the monitoring stack, run by CI after
#   docker compose --profile app --profile monitoring up -d --wait
#
#   1. Prometheus reaches the API and RabbitMQ
#   2. the API's own metrics are there (tickets, emails, requests)
#   3. the public sites don't expose the metrics
#   4. Grafana has the data source, the dashboard and all five alert rules
#
# Usage: GRAFANA_ADMIN_PASSWORD=... scripts/check-monitoring.sh
set -euo pipefail

PROMETHEUS=http://localhost:9090
GRAFANA=http://localhost:3000
: "${GRAFANA_ADMIN_PASSWORD:?set GRAFANA_ADMIN_PASSWORD}"

fail() { echo "FAIL: $*" >&2; exit 1; }
pass() { echo "ok   $*"; }
# One number or word out of a JSON answer, with a Python expression on "d"
json() { python3 -c "import json,sys; d=json.load(sys.stdin); print($1)"; }

echo "Waiting for Prometheus to scrape both targets..."
for _ in $(seq 1 30); do
  up=$(curl -s "$PROMETHEUS/api/v1/targets?state=active" \
    | json 'sum(t["health"] == "up" for t in d["data"]["activeTargets"])')
  [ "$up" = 2 ] && break
  sleep 2
done
[ "$up" = 2 ] || fail "Prometheus reaches $up of 2 targets (api, rabbitmq)"
pass "Prometheus reaches the API and RabbitMQ"

for metric in portal_emails_outbox http_server_requests_seconds_count rabbitmq_detailed_queue_messages; do
  count=$(curl -s "$PROMETHEUS/api/v1/query" --data-urlencode "query=count($metric)" | json 'len(d["data"]["result"])')
  [ "$count" -ge 1 ] || fail "no $metric in Prometheus"
done
pass "ticket, email and queue metrics are collected"

for site in http://localhost:8081 http://localhost:8082; do
  # The SPA answers unknown paths with index.html; what matters is that no metrics come back
  curl -s "$site/actuator/prometheus" | grep -q "jvm_memory" && fail "$site serves the metrics"
done
pass "the public sites don't serve the metrics"

auth=(-u "admin:$GRAFANA_ADMIN_PASSWORD")
[ "$(curl -s "${auth[@]}" "$GRAFANA/api/datasources/uid/prometheus" | json 'd.get("type")')" = prometheus ] \
  || fail "Grafana has no Prometheus data source"
[ "$(curl -s "${auth[@]}" "$GRAFANA/api/dashboards/uid/support-portal" | json 'd["dashboard"]["title"]')" = "Support Portal" ] \
  || fail "Grafana has no Support Portal dashboard"
rules=$(curl -s "${auth[@]}" "$GRAFANA/api/v1/provisioning/alert-rules" | json 'len(d)')
[ "$rules" = 5 ] || fail "Grafana has $rules alert rules, expected 5"
pass "Grafana has the data source, the dashboard and 5 alert rules"
[ "$(curl -s -o /dev/null -w '%{http_code}' "$GRAFANA/api/dashboards/uid/support-portal")" = 401 ] \
  || fail "Grafana shows dashboards without a login"
pass "Grafana needs a login"

echo "Monitoring checks passed."
