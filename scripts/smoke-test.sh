#!/usr/bin/env bash
# End-to-end check of the full Docker stack, run by CI after
#   docker compose --profile app up -d --build
# It uses the system the way a person would: through the two websites (nginx), not the API directly.
#
#   1. a customer submits a ticket with a screenshot through the Customer App
#   2. the public site refuses everything except that one call (admin API, login)
#   3. an admin logs in through the Admin App and finds the ticket and its screenshot
#   4. both emails arrive in Mailpit
#   5. the admin adds an internal note and a reply, and only the reply is emailed
#
# Usage: ADMIN_EMAIL=... ADMIN_PASSWORD=... scripts/smoke-test.sh
set -euo pipefail

CUSTOMER=http://localhost:8081
ADMIN=http://localhost:8082
API=http://localhost:8080
MAILPIT=http://localhost:8025
: "${ADMIN_EMAIL:?set ADMIN_EMAIL}"
: "${ADMIN_PASSWORD:?set ADMIN_PASSWORD}"

fail() { echo "FAIL: $*" >&2; exit 1; }
pass() { echo "ok   $*"; }

# Status code only; the body goes to /tmp/body for later checks
status() { curl -s -o /tmp/body -w '%{http_code}' "$@"; }

echo "Waiting for the API to start (Flyway + Spring can take a while on the first run)..."
for _ in $(seq 1 90); do
  # An empty login body gives 400 once the API is up; 000 means not listening yet
  code=$(status -X POST "$API/api/auth/login" -H 'Content-Type: application/json' -d '{}') || true
  [ "$code" = "400" ] && break
  sleep 2
done
[ "$code" = "400" ] || fail "API did not start (last status $code)"
pass "API is up"

# --- 1. Customer submits a ticket with a 1x1 PNG through the Customer App ---
WORK=$(mktemp -d)
printf '%s' 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' \
  | base64 -d > "$WORK/screenshot.png"
cat > "$WORK/ticket.json" <<'JSON'
{
  "customerName": "Smoke Test",
  "email": "customer@example.com",
  "ccEmails": "manager@example.com",
  "priority": "HIGH",
  "complaintType": "COMPLAINT",
  "contactNo": "+91 9876543210",
  "organizationName": "Example Pvt Ltd",
  "cloudUsername": "smoke",
  "serverNameOrIp": "srv-smoke-01",
  "subject": "Smoke test ticket",
  "message": "Created by scripts/smoke-test.sh"
}
JSON

code=$(status -X POST "$CUSTOMER/api/tickets" \
  -F "ticket=@$WORK/ticket.json;type=application/json" \
  -F "files=@$WORK/screenshot.png;type=image/png")
[ "$code" = "201" ] || fail "create ticket via Customer App: expected 201, got $code: $(cat /tmp/body)"
TICKET_NO=$(jq -r '.ticketNo' /tmp/body)
[[ "$TICKET_NO" =~ ^CW-[0-9]{8}-[0-9]{4}$ ]] || fail "unexpected ticket number: $TICKET_NO"
pass "customer created $TICKET_NO through the Customer App"

# --- 2. The public site exposes nothing else ---
code=$(status "$CUSTOMER/api/admin/tickets")
[ "$code" = "404" ] || fail "admin API through the Customer App: expected 404, got $code"
code=$(status -X POST "$CUSTOMER/api/auth/login" -H 'Content-Type: application/json' -d '{}')
[ "$code" = "404" ] || fail "login through the Customer App: expected 404, got $code"
pass "Customer App blocks the admin API and login"

# --- 3. Admin logs in through the Admin App and sees the ticket ---
code=$(status "$ADMIN/api/admin/tickets")
[ "$code" = "401" ] || fail "admin list without a token: expected 401, got $code"

LOGIN=$(jq -n --arg e "$ADMIN_EMAIL" --arg p "$ADMIN_PASSWORD" '{email: $e, password: $p}')
code=$(status -X POST "$ADMIN/api/auth/login" -H 'Content-Type: application/json' -d "$LOGIN")
[ "$code" = "200" ] || fail "admin login: expected 200, got $code"
TOKEN=$(jq -r '.accessToken' /tmp/body)
pass "admin logged in through the Admin App"

code=$(status "$ADMIN/api/admin/tickets?search=$TICKET_NO" -H "Authorization: Bearer $TOKEN")
[ "$code" = "200" ] || fail "admin ticket list: expected 200, got $code"
ID=$(jq -r '.content[0].id' /tmp/body)
[ "$(jq -r '.content[0].ticketNo' /tmp/body)" = "$TICKET_NO" ] || fail "ticket $TICKET_NO not found in the admin list"

code=$(status "$ADMIN/api/admin/tickets/$ID" -H "Authorization: Bearer $TOKEN")
[ "$code" = "200" ] || fail "admin ticket detail: expected 200, got $code"
ATTACHMENT_ID=$(jq -r '.attachments[0].id' /tmp/body)

# The file was written by the non-root API user into the uploads volume; read it back
code=$(curl -s -o "$WORK/downloaded.png" -w '%{http_code}' \
  "$ADMIN/api/admin/tickets/$ID/attachments/$ATTACHMENT_ID" -H "Authorization: Bearer $TOKEN")
[ "$code" = "200" ] || fail "attachment download: expected 200, got $code"
cmp -s "$WORK/screenshot.png" "$WORK/downloaded.png" || fail "downloaded attachment differs from the upload"
pass "admin found the ticket and downloaded its screenshot"

# --- 4. Both emails reached Mailpit (they are sent in the background, so poll) ---
for _ in $(seq 1 30); do
  COUNT=$(curl -s "$MAILPIT/api/v1/messages" \
    | jq --arg t "$TICKET_NO" '[.messages[]? | select(.Subject | contains($t))] | length')
  [ "$COUNT" -ge 2 ] && break
  sleep 1
done
[ "$COUNT" -ge 2 ] || fail "expected 2 emails for $TICKET_NO in Mailpit, found $COUNT"
pass "customer and back-office emails arrived in Mailpit"

# --- 5. A note stays inside, a reply is emailed to the customer ---
for body in '{"type": "INTERNAL_NOTE", "body": "Smoke test note"}' '{"type": "CUSTOMER_REPLY", "body": "Smoke test reply"}'; do
  code=$(status -X POST "$ADMIN/api/admin/tickets/$ID/comments" -H "Authorization: Bearer $TOKEN" \
    -H 'Content-Type: application/json' -d "$body")
  [ "$code" = "201" ] || fail "add comment: expected 201, got $code: $(cat /tmp/body)"
done
code=$(status "$ADMIN/api/admin/tickets/$ID/comments" -H "Authorization: Bearer $TOKEN")
[ "$code" = "200" ] || fail "list comments: expected 200, got $code"
[ "$(jq -r '[.[].type] | join(",")' /tmp/body)" = "INTERNAL_NOTE,CUSTOMER_REPLY" ] \
  || fail "unexpected comments: $(cat /tmp/body)"

for _ in $(seq 1 30); do
  REPLIES=$(curl -s "$MAILPIT/api/v1/messages" \
    | jq --arg s "[$TICKET_NO] Reply to your request" '[.messages[]? | select(.Subject | startswith($s))] | length')
  [ "$REPLIES" -ge 1 ] && break
  sleep 1
done
[ "$REPLIES" = "1" ] || fail "expected 1 reply email for $TICKET_NO in Mailpit, found $REPLIES"
pass "note saved, reply saved and emailed to the customer"

rm -rf "$WORK"
echo "Smoke test passed."
