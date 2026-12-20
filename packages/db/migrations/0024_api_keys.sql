-- API keys (board C5, roadmap F6.1, ADR 0019): an organization's keys for its systems and for agents over MCP.
-- Only the SHA-256 of a key is stored; the key itself is shown once, when it is made. Additive only.
CREATE TABLE IF NOT EXISTS "api_keys" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"name" text NOT NULL,
	-- The key's first characters (cpq_live_7Fa2), to tell keys apart on the page. Never enough to use it.
	"start" text NOT NULL,
	"key_hash" text NOT NULL,
	-- live: published versions only. test: the drafts too (board C5).
	"environment" text NOT NULL,
	-- What the key may do: configure, then the scopes other features add (integrations:write…).
	"scopes" text[] DEFAULT '{}' NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone,
	"revoked_by" text,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "api_keys_environment_ck" CHECK ("environment" in ('live', 'test'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "api_keys_hash_idx" ON "api_keys" ("key_hash");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "api_keys_org_idx" ON "api_keys" ("organization_id", "created_at");--> statement-breakpoint

-- Tenant isolation (ADR 0005). A second policy lets a request find its own key before the tenant is known:
-- only the row whose hash api_key_resolve put in app.api_key_hash, i.e. only by someone who has the key.
GRANT SELECT, INSERT, UPDATE ON api_keys TO app_rls;--> statement-breakpoint
REVOKE DELETE, TRUNCATE ON api_keys FROM app_rls;--> statement-breakpoint
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE api_keys FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS tenant_isolation ON api_keys;--> statement-breakpoint
CREATE POLICY tenant_isolation ON api_keys
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));--> statement-breakpoint
DROP POLICY IF EXISTS key_lookup ON api_keys;--> statement-breakpoint
CREATE POLICY key_lookup ON api_keys
  USING (key_hash = current_setting('app.api_key_hash', true))
  WITH CHECK (key_hash = current_setting('app.api_key_hash', true));--> statement-breakpoint

-- A request's key, by its hash: the key's organization, scopes and environment, if it is not revoked.
-- Marks it used. Returns nothing for an unknown or revoked key, and nothing about any other key.
CREATE OR REPLACE FUNCTION api_key_resolve(p_hash text)
RETURNS TABLE (id text, organization_id text, name text, scopes text[], environment text)
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('app.api_key_hash', p_hash, true);
  RETURN QUERY UPDATE api_keys SET last_used_at = now()
    WHERE api_keys.key_hash = p_hash AND api_keys.revoked_at IS NULL
    RETURNING api_keys.id, api_keys.organization_id, api_keys.name, api_keys.scopes, api_keys.environment;
  PERFORM set_config('app.api_key_hash', '', true);
END;
$$;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION api_key_resolve(text) TO app_rls;
