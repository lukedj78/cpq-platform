-- The platform's view of a tenant (console boards P1-P3, roadmap F2.12) and the functions switched on for it
-- (Capability, F2.10). Additive only: no row means what the app does today, an active tenant with the default
-- functions, so the code online before this migration keeps working.

-- What the platform knows about a tenant: plan label, status, trial end, data region. One row per organization,
-- written only by the console (outside any tenant); a tenant reads its own row to know it is suspended.
CREATE TABLE IF NOT EXISTS "tenant_profiles" (
	"organization_id" text PRIMARY KEY NOT NULL REFERENCES "organization"("id") ON DELETE CASCADE,
	"plan" text DEFAULT 'starter' NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"trial_ends_at" timestamp with time zone,
	"suspended_reason" text,
	"region" text DEFAULT 'eu-central' NOT NULL,
	-- The industry pack the console chose for the tenant (board P3): offered first when the owner starts.
	"pack_id" text,
	"updated_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tenant_profiles_plan_ck" CHECK ("plan" IN ('starter', 'professional', 'enterprise')),
	CONSTRAINT "tenant_profiles_status_ck" CHECK ("status" IN ('trial', 'active', 'suspended')),
	CONSTRAINT "tenant_profiles_trial_ck" CHECK ("status" <> 'trial' OR "trial_ends_at" IS NOT NULL),
	CONSTRAINT "tenant_profiles_reason_ck" CHECK ("suspended_reason" IS NULL OR char_length("suspended_reason") BETWEEN 1 AND 500),
	CONSTRAINT "tenant_profiles_region_ck" CHECK ("region" ~ '^[a-z][a-z0-9-]*$'),
	CONSTRAINT "tenant_profiles_pack_ck" CHECK ("pack_id" IS NULL OR "pack_id" ~ '^[a-z][a-z0-9-]*$')
);
--> statement-breakpoint
-- A function of the platform switched on or off for one organization (AI, widget, API, SDK, MCP…). The list of
-- functions and their defaults live in the code (packages/services/src/capabilities.ts); a row only records the
-- platform's choice for that tenant. Never read by the engine.
CREATE TABLE IF NOT EXISTS "organization_capabilities" (
	"organization_id" text NOT NULL REFERENCES "organization"("id") ON DELETE CASCADE,
	"capability" text NOT NULL,
	"enabled" boolean NOT NULL,
	"updated_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	PRIMARY KEY ("organization_id", "capability"),
	CONSTRAINT "organization_capabilities_key_ck" CHECK ("capability" ~ '^[a-z][a-z0-9-]*$')
);
--> statement-breakpoint
-- Migration 0000 grants every new table UPDATE and DELETE by default: take back what the app must not do.
GRANT SELECT, INSERT, UPDATE ON tenant_profiles TO app_rls;--> statement-breakpoint
REVOKE DELETE, TRUNCATE ON tenant_profiles FROM app_rls;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON organization_capabilities TO app_rls;--> statement-breakpoint
REVOKE DELETE, TRUNCATE ON organization_capabilities FROM app_rls;--> statement-breakpoint
-- Like industry_pack_tenants: inside a tenant's transaction a tenant sees only its own row and cannot write;
-- the console works outside any tenant (app.organization empty), sees every row and writes them.
ALTER TABLE tenant_profiles ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE tenant_profiles FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS tenant_isolation ON tenant_profiles;--> statement-breakpoint
CREATE POLICY tenant_isolation ON tenant_profiles
  USING (organization_id = current_setting('app.organization', true)
         OR coalesce(current_setting('app.organization', true), '') = '')
  WITH CHECK (coalesce(current_setting('app.organization', true), '') = '');--> statement-breakpoint
ALTER TABLE organization_capabilities ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE organization_capabilities FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS tenant_isolation ON organization_capabilities;--> statement-breakpoint
CREATE POLICY tenant_isolation ON organization_capabilities
  USING (organization_id = current_setting('app.organization', true)
         OR coalesce(current_setting('app.organization', true), '') = '')
  WITH CHECK (coalesce(current_setting('app.organization', true), '') = '');--> statement-breakpoint
-- Board P1: how many products each tenant has published and when it last did something. products and
-- audit_log are behind tenant RLS, so this reads each organization as that tenant, the way
-- industry_pack_usage() does, and returns counts and a time only, never a tenant's data.
CREATE OR REPLACE FUNCTION tenant_usage()
RETURNS TABLE ("organization_id" text, "products" bigint, "last_activity_at" timestamptz)
LANGUAGE plpgsql AS $$
DECLARE
  o record;
  prev text := current_setting('app.organization', true);
BEGIN
  FOR o IN SELECT "id" FROM "organization" ORDER BY "id" LOOP
    PERFORM set_config('app.organization', o."id", true);
    RETURN QUERY SELECT o."id",
      (SELECT count(*) FROM products p
        WHERE p."archived_at" IS NULL AND EXISTS (SELECT 1 FROM model_versions v WHERE v."product_id" = p."id")),
      (SELECT max(a."at") FROM audit_log a);
  END LOOP;
  PERFORM set_config('app.organization', coalesce(prev, ''), true);
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION tenant_usage() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION tenant_usage() TO app_rls;
