#!/usr/bin/env bash
# T-021 QA from scratch on a throwaway local Postgres: migrate, seed, start the compiled API, run every check.
# Usage (repo root): pnpm run build && bash specs/qa/scripts/run-all.sh   (first: npm i --no-package-lock in this folder)
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
SCRIPTS="$ROOT/specs/qa/scripts"
export QA_WORK="${QA_WORK:-$ROOT/.claude/worktrees/qa-tmp/run}"
PORT_DB="${QA_DB_PORT:-54350}" PORT_API="${QA_API_PORT:-4321}"
export QA_DATABASE_URL="postgresql://ayv:ayv@127.0.0.1:$PORT_DB/ayv_qa" QA_BASE="http://127.0.0.1:$PORT_API"
case "$QA_DATABASE_URL" in *rlwy*|*railway*) echo "refusing production URL" >&2; exit 1;; esac
BIN="$SCRIPTS/node_modules/@embedded-postgres/linux-x64/native/bin"
mkdir -p "$QA_WORK" && rm -rf "$QA_WORK/pgdata"
echo ayv > "$QA_WORK/pwfile"
"$BIN/initdb" -D "$QA_WORK/pgdata" -U ayv --pwfile="$QA_WORK/pwfile" -A md5 -E UTF8 --locale=C >/dev/null
"$BIN/pg_ctl" -D "$QA_WORK/pgdata" -o "-p $PORT_DB -k /tmp -c listen_addresses=127.0.0.1 -c max_connections=200" -l "$QA_WORK/pg.log" -w start >/dev/null
cleanup() { [ -f "$QA_WORK/api.pid" ] && kill "$(cat "$QA_WORK/api.pid")" 2>/dev/null || true; "$BIN/pg_ctl" -D "$QA_WORK/pgdata" -m fast stop >/dev/null 2>&1 || true; }
trap cleanup EXIT
node --input-type=module -e "import pg from '$SCRIPTS/node_modules/pg/lib/index.js'; const c = new pg.Client('postgresql://ayv:ayv@127.0.0.1:$PORT_DB/postgres'); await c.connect(); await c.query('CREATE DATABASE ayv_qa'); await c.end();"
# Explicit DATABASE_URL: process env wins over the root .env (which points at production).
(cd "$ROOT/apps/api" && DATABASE_URL="$QA_DATABASE_URL" npx prisma migrate deploy >/dev/null)
(cd "$ROOT" && DATABASE_URL="$QA_DATABASE_URL" npx tsx apps/api/prisma/seed.ts >/dev/null)
# `&` must bind to node alone (not to `cd && …`), so $! is the API's own PID.
cd "$ROOT"
DATABASE_URL="$QA_DATABASE_URL" PORT=$PORT_API NODE_ENV=production LOG_LEVEL=warn LOG_PRETTY=false LOG_AUTO_HTTP=false JWT_SECRET=qa-secret JWT_EXPIRATION=1d LOGIN_THROTTLE_LIMIT=1000 \
	nohup node apps/api/dist/src/main.js > "$QA_WORK/api.log" 2>&1 &
echo $! > "$QA_WORK/api.pid"
for _ in $(seq 1 60); do curl -s -o /dev/null "$QA_BASE/api" && break; sleep 0.5; done
fail=0
cd "$SCRIPTS"
for step in e2e perms integrity; do echo "== $step"; node "$step.mjs" || fail=1; done
echo "== perf-seed"; node --input-type=module -e "import { db } from './lib.mjs'; import { readFileSync } from 'node:fs'; const r = await db.query(readFileSync('perf-seed.sql', 'utf8')); console.log(r.at(-1).rows[0]); await db.end();"
echo "== perf"; node perf.mjs || fail=1
for b in ${QA_BROWSERS:-chromium chrome firefox}; do echo "== tour $b"; node tour.mjs "$b" "$([ "$b" = chromium ] && echo full || echo smoke)" || fail=1; done
exit $fail
