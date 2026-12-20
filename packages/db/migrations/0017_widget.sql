-- Configurator widget on the customer's site (F6.8, boards H1-H3, G8, C8). Additive only.
-- widget_settings: one row per organization, written from Settings > Widget (C8). Without a row, or with
-- enabled = false, the widget does not load (H8).
CREATE TABLE IF NOT EXISTS "widget_settings" (
	"organization_id" text PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"show_price" boolean DEFAULT false NOT NULL,
	"product_ids" text[] DEFAULT '{}' NOT NULL,
	"allowed_domains" text[] DEFAULT '{}' NOT NULL,
	"updated_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

-- site_requests: a quote request sent from the widget (H2), with the configuration the end customer made.
CREATE TABLE IF NOT EXISTS "site_requests" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"configuration_id" text NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text,
	"postcode" text,
	"message" text,
	"consent_at" timestamp with time zone NOT NULL,
	"locale" text NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_requests_status_ck" CHECK ("site_requests"."status" in ('new', 'handled', 'archived')),
	CONSTRAINT "site_requests_configuration_fk" FOREIGN KEY ("organization_id", "configuration_id")
		REFERENCES "configurations"("organization_id", "id")
);
CREATE INDEX IF NOT EXISTS "site_requests_org_status_idx" ON "site_requests" ("organization_id", "status", "created_at");

-- Tenant isolation (ADR 0005).
GRANT SELECT, INSERT, UPDATE, DELETE ON widget_settings, site_requests TO app_rls;
ALTER TABLE widget_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE widget_settings FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON widget_settings;
CREATE POLICY tenant_isolation ON widget_settings
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));
ALTER TABLE site_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_requests FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON site_requests;
CREATE POLICY tenant_isolation ON site_requests
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));
