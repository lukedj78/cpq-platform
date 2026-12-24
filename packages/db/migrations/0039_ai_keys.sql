-- Each organization's own key to an AI provider (BYOK, board C14, roadmap F4.1.4; Luca's choice of 2026-12-24).
-- The key is stored encrypted (AES-256-GCM with EVE_KEYS_SECRET, which never enters the database, bound to its
-- organization and provider), with its last four characters for the page. Isolated per tenant (ADR 0005): a key
-- never serves another organization. No existing row changes.
CREATE TABLE IF NOT EXISTS "ai_keys" (
	"organization_id" text NOT NULL,
	"provider" text NOT NULL,
	"ciphertext" text NOT NULL,
	"last4" text NOT NULL,
	"updated_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	PRIMARY KEY ("organization_id", "provider")
);
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON ai_keys TO app_rls;--> statement-breakpoint
REVOKE TRUNCATE ON ai_keys FROM app_rls;--> statement-breakpoint
ALTER TABLE ai_keys ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE ai_keys FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS tenant_isolation ON ai_keys;--> statement-breakpoint
CREATE POLICY tenant_isolation ON ai_keys
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));
