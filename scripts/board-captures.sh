#!/usr/bin/env bash
# Board captures (page = board) that come out the same on every run: a fresh database and a fixed clock.
#
#   OWNER_DATABASE_URL=… DATABASE_URL=… APP_DB_PASSWORD=… BETTER_AUTH_SECRET=… scripts/board-captures.sh [playwright args]
#
# The boards draw one moment: 20 December 2026, 09:00 UTC (BOARDS_NOW). Lists say "ieri", "12 dic",
# "scade fra 3 gg" from today, and the seeds write their dates from today too: with the real clock a page
# drifts from its board a little more every day. libfaketime (`apt install faketime`) starts the test
# runner, `next dev` and the browser at that moment; the clock then runs as usual. The seeds are not
# idempotent (packs, platform people), so the database is emptied and migrated first.
# Never point this at a database you care about: it drops the public schema.
set -euo pipefail
: "${OWNER_DATABASE_URL:?}" "${DATABASE_URL:?}" "${APP_DB_PASSWORD:?}" "${BETTER_AUTH_SECRET:?}"
command -v faketime >/dev/null || { echo "board-captures: libfaketime is missing (apt install faketime)" >&2; exit 1; }
root="$(cd "$(dirname "$0")/.." && pwd)"
port="${E2E_PORT:-3100}"
if curl -s -o /dev/null "http://localhost:$port"; then
  echo "board-captures: a server is already on :$port; stop it, or the captures reuse its real clock" >&2
  exit 1
fi
export BOARDS=1 BOARDS_OUT="${BOARDS_OUT:-/tmp/boards}" TZ=UTC
mkdir -p "$BOARDS_OUT"
psql -X -q "$OWNER_DATABASE_URL" -v ON_ERROR_STOP=1 -c 'DROP SCHEMA public CASCADE' -c 'CREATE SCHEMA public'
pnpm --dir "$root" --filter @cpq-platform/db db:migrate
psql -X -q "$OWNER_DATABASE_URL" -v ON_ERROR_STOP=1 -f "$root/packages/db/scripts/create-app-login.sql"
cd "$root/apps/web"
exec faketime "${BOARDS_NOW:-2026-12-20 09:00:00}" pnpm exec playwright test e2e/boards "$@"
