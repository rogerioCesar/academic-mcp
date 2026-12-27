#!/bin/bash
# Only sourced by the dedicated PostgreSQL image on first initialization.
(
  set -euo pipefail
  [[ "$BENCHMARK_DB_PASSWORD" =~ ^[a-zA-Z0-9_-]{20,}$ ]] || exit 1
  psql -X -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
\getenv pass BENCHMARK_DB_PASSWORD
CREATE ROLE academic_experiment LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'pass';
SELECT 'academic-mcp:local:v1:' || gen_random_uuid() AS marker \gset
SELECT format('CREATE DATABASE %I OWNER academic_experiment', name)
FROM unnest(ARRAY['library_experiment','napne_experiment','neabi_experiment','student_assistance_experiment']) AS name \gexec
SELECT format('COMMENT ON DATABASE %I IS %L', datname, :'marker')
FROM pg_database WHERE datdba = 'academic_experiment'::regrole \gexec
SQL
)
