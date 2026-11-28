#!/usr/bin/env bash
# For each test file: applies every migration to a fresh throwaway database and runs the access checks.
# Needs psql and a Postgres server; set PGHOST/PGUSER/PGPASSWORD as needed.
set -euo pipefail
cd "$(dirname "$0")/.."
db="bbr_test_$$"
cleanup() {
  dropdb --if-exists "$db" 2>/dev/null
  for r in anon authenticated; do psql -q -d postgres -c "drop role if exists $r" >/dev/null 2>&1 || true; done
}
trap cleanup EXIT
for t in tests/*_test.sql; do
  cleanup
  createdb "$db"
  psql -q -v ON_ERROR_STOP=1 -d "$db" -f tests/auth_stub.sql
  for f in migrations/*.sql; do psql -q -v ON_ERROR_STOP=1 -d "$db" -f "$f"; done
  echo "== $t"
  psql -X -q -t -v ON_ERROR_STOP=1 -d "$db" -f "$t" | grep -v "^\s*$"
done
