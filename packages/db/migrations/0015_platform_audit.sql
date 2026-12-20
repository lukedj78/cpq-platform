-- The platform's register (boards P19, Z13, P17 "Registro"): what operators did from the console,
-- who to, why. A platform table, read and written outside any tenant: no tenant RLS. The rows are not a
-- tenant's; touched_organization_id only says which tenant an entry touches, so the tenant's register can show it.
-- Append-only: rows are never changed or deleted.

CREATE TABLE IF NOT EXISTS platform_audit_log (
  "id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
  "at" timestamp with time zone DEFAULT now() NOT NULL,
  -- The operator who acted.
  "actor_id" text NOT NULL,
  -- What happened: impersonation.start, impersonation.end, user.ban, user.unban, user.role, session.revoke.
  "action" text NOT NULL,
  "target_user_id" text,
  "touched_organization_id" text,
  -- For an impersonation: the session it opened.
  "session_id" text,
  "reason" text,
  "details" jsonb DEFAULT '{}'::jsonb NOT NULL
);

CREATE INDEX IF NOT EXISTS platform_audit_log_target_idx ON platform_audit_log ("target_user_id", "at" DESC);
CREATE INDEX IF NOT EXISTS platform_audit_log_session_idx ON platform_audit_log ("session_id");
CREATE INDEX IF NOT EXISTS platform_audit_log_org_idx ON platform_audit_log ("touched_organization_id", "at" DESC);

GRANT SELECT, INSERT ON platform_audit_log TO app_rls;
REVOKE UPDATE, DELETE, TRUNCATE ON platform_audit_log FROM app_rls;
