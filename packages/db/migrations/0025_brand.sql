-- The organization's brand (white label, board C38, roadmap F2.13): colours, typeface, corners, where the
-- brand applies and the logos. Data only: the brand never reaches the engine. One row per organization,
-- isolated per tenant (ADR 0005); no row means the platform's own look.
CREATE TABLE IF NOT EXISTS "brand_settings" (
	"organization_id" text PRIMARY KEY NOT NULL,
	"values" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON brand_settings TO app_rls;--> statement-breakpoint
REVOKE DELETE, TRUNCATE ON brand_settings FROM app_rls;--> statement-breakpoint
ALTER TABLE brand_settings ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE brand_settings FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS tenant_isolation ON brand_settings;--> statement-breakpoint
CREATE POLICY tenant_isolation ON brand_settings
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));
