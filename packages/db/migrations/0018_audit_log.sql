-- The organization's activity register (boards C7, C29; roadmap F2.5): every change, whoever made it and
-- from wherever it came (app, eve, API, MCP, an industry pack, the platform's staff). Isolated per tenant
-- (ADR 0005) and append-only for the application role: rows are never changed or deleted.
CREATE TABLE IF NOT EXISTS "audit_log" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	-- The user who acted; for an API key or an MCP client, the key or client id.
	"actor_id" text NOT NULL,
	"channel" text NOT NULL,
	-- What happened, as a stable code: model.change, model.review_requested, model.publish, member.role…
	"action" text NOT NULL,
	-- What it happened to: a kind (product, quote, member…), its id and a label readable on its own.
	"subject_type" text NOT NULL,
	"subject_id" text,
	"subject_label" text,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "audit_log" DROP CONSTRAINT IF EXISTS "audit_log_channel_check";--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_channel_check"
  CHECK ("channel" IN ('ui', 'eve', 'api', 'mcp', 'pack', 'platform'));--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_log_org_at_idx" ON "audit_log" ("organization_id", "at" DESC);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_log_actor_idx" ON "audit_log" ("organization_id", "actor_id", "at" DESC);--> statement-breakpoint
GRANT SELECT, INSERT ON audit_log TO app_rls;--> statement-breakpoint
REVOKE UPDATE, DELETE, TRUNCATE ON audit_log FROM app_rls;--> statement-breakpoint
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE audit_log FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS tenant_isolation ON audit_log;--> statement-breakpoint
CREATE POLICY tenant_isolation ON audit_log
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));
