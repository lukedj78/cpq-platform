-- Run as the OWNER, once per environment and on every rotation. The password comes from the
-- environment, never from the command line or a file:
--   APP_DB_PASSWORD=… psql -X "$OWNER_DATABASE_URL" -v ON_ERROR_STOP=1 -f packages/db/scripts/create-app-login.sql
\getenv pw APP_DB_PASSWORD
\if :{?pw}
SELECT format('CREATE ROLE app_user LOGIN IN ROLE app_rls PASSWORD %L', :'pw')
  WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') \gexec
SELECT format('ALTER ROLE app_user PASSWORD %L', :'pw') \gexec
\else
\echo 'APP_DB_PASSWORD is not set'
\quit
\endif
