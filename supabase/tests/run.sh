#!/usr/bin/env bash
# Applies every migration to a throwaway database and runs the access checks.
# Needs psql and a Postgres server; set PGHOST/PGUSER/PGPASSWORD as needed.
set -euo pipefail
cd "$(dirname "$0")/.."
db="bbr_test_$$"
createdb "$db"
trap 'dropdb --if-exists "$db"; for r in anon authenticated; do psql -q -d postgres -c "drop role if exists $r" >/dev/null 2>&1 || true; done' EXIT
psql -q -v ON_ERROR_STOP=1 -d "$db" -f tests/auth_stub.sql
for f in migrations/*.sql; do psql -q -v ON_ERROR_STOP=1 -d "$db" -f "$f"; done
psql -X -q -t -v ON_ERROR_STOP=1 -d "$db" -f tests/connect_test.sql | grep -v "^\s*$"
