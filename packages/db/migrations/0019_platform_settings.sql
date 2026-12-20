-- The platform's settings (boards P21-P26): one row a section of the console's Impostazioni, its values as JSON.
-- A platform table, read and written outside any tenant: no tenant RLS, no tenant's rows. Every change also goes to
-- platform_audit_log ("settings.update"), with who and which fields.

CREATE TABLE IF NOT EXISTS platform_settings (
  "section" text PRIMARY KEY NOT NULL,
  "values" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "updated_by" text,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

GRANT SELECT, INSERT, UPDATE ON platform_settings TO app_rls;
REVOKE DELETE, TRUNCATE ON platform_settings FROM app_rls;
