-- REST API v1 (roadmap F6.1): idempotency keys, a rate limit shared by every server, and the external reference an
-- ERP writes on what it imported. Additive only: the version online now keeps working before and after.

-- A write sent with `Idempotency-Key` runs once: a repeat with the same key and the same request gets the stored
-- answer; with another request, a conflict. Kept a day (the API clears older rows).
CREATE TABLE IF NOT EXISTS "api_idempotency_keys" (
	"organization_id" text NOT NULL,
	"api_key_id" text NOT NULL,
	"idempotency_key" text NOT NULL,
	-- method, path and SHA-256 of the body: the same key on another request is refused.
	"request_hash" text NOT NULL,
	-- Null while the first request is still running.
	"response_status" integer,
	"response_body" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "api_idempotency_keys_pk" PRIMARY KEY ("organization_id", "api_key_id", "idempotency_key"),
	CONSTRAINT "api_idempotency_keys_key_ck" CHECK (length("idempotency_key") between 1 and 255)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "api_idempotency_keys_created_idx" ON "api_idempotency_keys" ("organization_id", "created_at");--> statement-breakpoint

-- Requests per key and minute, counted in the database so every server sees the same number.
CREATE TABLE IF NOT EXISTS "api_rate_windows" (
	"organization_id" text NOT NULL,
	"api_key_id" text NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "api_rate_windows_pk" PRIMARY KEY ("organization_id", "api_key_id", "window_start")
);
--> statement-breakpoint

-- What another system calls a quote or a site request, and when it marked it imported (F6.1.6). In a table of its
-- own: a quote is a frozen snapshot the app role may not update (0008), and a mark from outside does not change it.
CREATE TABLE IF NOT EXISTS "external_refs" (
	"organization_id" text NOT NULL,
	"subject_type" text NOT NULL,
	"subject_id" text NOT NULL,
	"external_ref" text NOT NULL,
	-- The API key that wrote it last.
	"api_key_id" text NOT NULL,
	"synced_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "external_refs_pk" PRIMARY KEY ("organization_id", "subject_type", "subject_id"),
	CONSTRAINT "external_refs_type_ck" CHECK ("subject_type" in ('quote', 'site_request')),
	CONSTRAINT "external_refs_ref_ck" CHECK (length("external_ref") between 1 and 200)
);
--> statement-breakpoint

-- Tenant isolation (ADR 0005).
GRANT SELECT, INSERT, UPDATE, DELETE ON api_idempotency_keys TO app_rls;--> statement-breakpoint
ALTER TABLE api_idempotency_keys ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE api_idempotency_keys FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS tenant_isolation ON api_idempotency_keys;--> statement-breakpoint
CREATE POLICY tenant_isolation ON api_idempotency_keys
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON api_rate_windows TO app_rls;--> statement-breakpoint
ALTER TABLE api_rate_windows ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE api_rate_windows FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS tenant_isolation ON api_rate_windows;--> statement-breakpoint
CREATE POLICY tenant_isolation ON api_rate_windows
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON external_refs TO app_rls;--> statement-breakpoint
REVOKE DELETE, TRUNCATE ON external_refs FROM app_rls;--> statement-breakpoint
ALTER TABLE external_refs ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE external_refs FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS tenant_isolation ON external_refs;--> statement-breakpoint
CREATE POLICY tenant_isolation ON external_refs
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));
