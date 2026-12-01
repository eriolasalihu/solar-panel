#!/bin/bash
# Integration tests: the real API (guards, validation, transactions, locks)
# against a real PostgreSQL database that exists only for this run.
#
#   npm run test:integration
#
# Locally: creates a throwaway database (acsolar_it_<pid>) on the same server
# as DATABASE_URL in .env, applies every migration, runs the tests and drops
# it again. Your own database is never touched.
# CI: TEST_DATABASE_URL points at the job's own empty Postgres instead.
set -euo pipefail
cd "$(dirname "$0")/.."

PSQL=$(command -v psql || echo /opt/homebrew/opt/postgresql@17/bin/psql)
created=''

if [[ -n "${TEST_DATABASE_URL:-}" ]]; then
  url="$TEST_DATABASE_URL"
else
  dev=$(grep '^DATABASE_URL=' .env | cut -d= -f2- | tr -d '"')
  server="${dev%%\?*}"
  server="${server%/*}"
  name="acsolar_it_$$"
  url="$server/$name?schema=public"
  "$PSQL" "$server/postgres" -qc "CREATE DATABASE $name" >/dev/null
  created="$name"
  # Dropped even when a test fails or the run is interrupted.
  trap '"$PSQL" "$server/postgres" -qc "DROP DATABASE IF EXISTS $created WITH (FORCE)" >/dev/null' EXIT
fi

# A last guard: the database name must say it is a test database.
db="${url%%\?*}"
db="${db##*/}"
if [[ ! "$db" =~ (_it_|test) ]]; then
  echo "Refusing to run: \"$db\" doesn't look like a test database." >&2
  exit 1
fi

echo "Integration database: $db"
DATABASE_URL="$url" npx prisma migrate deploy >/dev/null

# The migrations must build exactly the schema in prisma/schema/: a change to
# a .prisma file without its migration fails here, not on Render.
if ! DATABASE_URL="$url" npx prisma migrate diff --from-schema-datasource prisma/schema \
  --to-schema-datamodel prisma/schema --exit-code >/dev/null 2>&1; then
  echo "The migrations don't match prisma/schema/. Missing SQL:" >&2
  DATABASE_URL="$url" npx prisma migrate diff --from-schema-datasource prisma/schema \
    --to-schema-datamodel prisma/schema --script >&2
  exit 1
fi
echo "Migrations match the schema."

# TERRENI_KULM_V1 is pinned off so a developer's own .env cannot change what
# the ground tests see; the roof tests switch it on for themselves. The
# same for FINANCA_V2 (finance-v2.int-spec turns it on).
run_jest() {
  NODE_ENV=test \
  TERRENI_KULM_V1=false \
  FINANCA_V2=false \
  DATABASE_URL="$url" \
  JWT_SECRET="integration-test-secret-integration-test-secret" \
    npx jest --config test/jest-integration.json --runInBand "$@"
}

if [[ $# -gt 0 ]]; then
  run_jest "$@"
else
  # The Financa fixtures dataset checks whole-company totals, so it runs
  # first, on the still-empty database; then everything else.
  run_jest finance-v2-fixtures
  run_jest --testPathIgnorePatterns finance-v2-fixtures
fi
