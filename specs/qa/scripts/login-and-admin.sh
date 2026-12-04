#!/usr/bin/env bash
# T-022 on a throwaway local Postgres 17.5: the last-admin rule under concurrency, then the login throttle.
# Usage (repo root): pnpm run build && bash specs/qa/scripts/login-and-admin.sh   (first: npm i --no-package-lock in this folder)
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
BIN="$ROOT/specs/qa/scripts/node_modules/@embedded-postgres/linux-x64/native/bin"
WORK="${QA_WORK:-$ROOT/.claude/worktrees/qa-tmp/login-and-admin}"
PORT_DB="${QA_DB_PORT:-54351}" PORT_API="${QA_API_PORT:-4322}"
URL="postgresql://ayv:ayv@127.0.0.1:$PORT_DB/postgres" BASE="http://127.0.0.1:$PORT_API"
rm -rf "$WORK" && mkdir -p "$WORK" && echo ayv > "$WORK/pwfile"
"$BIN/initdb" -D "$WORK/pgdata" -U ayv --pwfile="$WORK/pwfile" -A md5 -E UTF8 --locale=C >/dev/null
"$BIN/pg_ctl" -D "$WORK/pgdata" -o "-p $PORT_DB -c listen_addresses=127.0.0.1 -c unix_socket_directories=" -l "$WORK/pg.log" -w start >/dev/null
cleanup() { kill "${API_PID:-}" 2>/dev/null || true; "$BIN/pg_ctl" -D "$WORK/pgdata" -m fast stop >/dev/null 2>&1 || true; }
trap cleanup EXIT
# Explicit DATABASE_URL: process env wins over the root .env (which points at production).
(cd "$ROOT/apps/api" && DATABASE_URL="$URL" npx prisma migrate deploy >/dev/null)

echo "== last admin (two admins demoting or deactivating each other at once)"
(cd "$ROOT/apps/api" && TEST_DATABASE_URL="$URL" npx vitest run src/modules/users/users.service.pg.spec.ts)

echo "== login throttle (10 per minute per client IP)"
(cd "$ROOT" && DATABASE_URL="$URL" npx tsx apps/api/prisma/seed.ts >/dev/null)
cd "$ROOT"
DATABASE_URL="$URL" PORT=$PORT_API NODE_ENV=production LOG_PRETTY=false LOG_AUTO_HTTP=false JWT_SECRET=qa-secret JWT_EXPIRATION=1d \
	node apps/api/dist/src/main.js > "$WORK/api.log" 2>&1 &
API_PID=$!
for _ in $(seq 1 60); do curl -s -o /dev/null "$BASE/api" && break; sleep 0.5; done
kill -0 "$API_PID"  # a port already taken would leave curl talking to another server
# X-Real-IP stands in for the client IP that Railway's edge sets; $3 is an optional spoofed X-Forwarded-For.
login() { curl -s -o "$WORK/body" -w '%{http_code}' -X POST "$BASE/api/auth/login" -H 'content-type: application/json' -H "x-real-ip: $1" -H "x-forwarded-for: ${3:-$1}" -d "$2"; }
fail=0
check() { if [ "$2" = "$3" ]; then echo "PASS $1"; else echo "FAIL $1 (got $2, want $3)"; fail=1; fi; }
nobody='{"username":"qa.nadie","password":"x"}'
for i in $(seq 1 10); do check "attempt $i from 203.0.113.7 reaches the password check" "$(login 203.0.113.7 "$nobody")" 401; done
# A client-sent X-Forwarded-For is ignored: Railway passes it through untouched, only X-Real-IP counts.
check "attempt 11 from 203.0.113.7, with a spoofed X-Forwarded-For, is throttled" "$(login 203.0.113.7 "$nobody" 1.2.3.4)" 429
check "429 message is in Spanish" "$(node -p "JSON.parse(require('fs').readFileSync('$WORK/body', 'utf8')).message")" "Demasiados intentos. Espera un minuto."
check "admin from 198.51.100.9 still signs in" "$(login 198.51.100.9 '{"username":"admin","password":"Ayv12345"}')" 200
check "login logs carry the client IP" "$(grep -c '"ip":"203.0.113.7".*user not found' "$WORK/api.log")" 10
exit $fail
