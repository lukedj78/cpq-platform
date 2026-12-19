-- Run as the database OWNER. Creates the group role the application logs in through.
-- The login role itself (with its password) is created outside the repository:
-- scripts/create-app-login.sql, password from APP_DB_PASSWORD (never committed).
-- pgvector (CREATE EXTENSION vector) arrives with the knowledge tables in R2 (ADR 0015).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_rls') THEN
    CREATE ROLE app_rls NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
  END IF;
END $$;
GRANT USAGE ON SCHEMA public TO app_rls;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_rls;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO app_rls;
