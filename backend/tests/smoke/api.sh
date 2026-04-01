#!/usr/bin/env bash
# Smoke tests — run against local backend (pnpm dev:backend)
# Usage: bash tests/smoke/api.sh [base_url]
set -e

BASE="${1:-http://localhost:8787}"
echo "Testing: $BASE"
echo ""

# Health check
echo -n "GET /health ... "
curl -sf "$BASE/health" | grep -q '"status":"ok"' && echo "OK" || { echo "FAIL"; exit 1; }

# Register
echo -n "POST /api/auth/register ... "
REGISTER_RESP=$(curl -sf -X POST "$BASE/api/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"email":"smoke@test.local","password":"smoke1234"}')
TOKEN=$(echo "$REGISTER_RESP" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
[ -n "$TOKEN" ] && echo "OK (token received)" || { echo "FAIL"; echo "$REGISTER_RESP"; exit 1; }

# Login
echo -n "POST /api/auth/login ... "
LOGIN_RESP=$(curl -sf -X POST "$BASE/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"smoke@test.local","password":"smoke1234"}')
TOKEN=$(echo "$LOGIN_RESP" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
[ -n "$TOKEN" ] && echo "OK" || { echo "FAIL"; echo "$LOGIN_RESP"; exit 1; }

# Create task
echo -n "POST /api/tasks ... "
CREATE_RESP=$(curl -sf -X POST "$BASE/api/tasks" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"title":"Smoke test task","priority":"high"}')
TASK_ID=$(echo "$CREATE_RESP" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
[ -n "$TASK_ID" ] && echo "OK (id: $TASK_ID)" || { echo "FAIL"; echo "$CREATE_RESP"; exit 1; }

# List tasks
echo -n "GET /api/tasks ... "
curl -sf "$BASE/api/tasks" \
  -H "Authorization: Bearer $TOKEN" | grep -q '"data"' && echo "OK" || { echo "FAIL"; exit 1; }

# Update status
echo -n "PATCH /api/tasks/:id/status ... "
STATUS_RESP=$(curl -sf -X PATCH "$BASE/api/tasks/$TASK_ID/status" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"status":"in_progress"}')
echo "$STATUS_RESP" | grep -q '"in_progress"' && echo "OK" || { echo "FAIL"; echo "$STATUS_RESP"; exit 1; }

# Delete task
echo -n "DELETE /api/tasks/:id ... "
curl -sf -X DELETE "$BASE/api/tasks/$TASK_ID" \
  -H "Authorization: Bearer $TOKEN" -o /dev/null && echo "OK" || { echo "FAIL"; exit 1; }

echo ""
echo "All smoke tests passed."
