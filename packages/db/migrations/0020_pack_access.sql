-- Who can use an industry pack (board P31, roadmap F1.9.10). Additive only.
-- A pack is for every tenant unless the platform limits it to chosen tenants. The rows are keyed by
-- pack id without a foreign key to industry_packs, so a pack shipped with the code can be limited
-- too. No row means "every tenant", the behaviour before this migration.
CREATE TABLE IF NOT EXISTS industry_pack_access (
  "pack_id" text PRIMARY KEY,
  "audience" text DEFAULT 'all' NOT NULL,
  "updated_by" text NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "industry_pack_access_id_ck" CHECK ("pack_id" ~ '^[a-z][a-z0-9-]*$'),
  CONSTRAINT "industry_pack_access_audience_ck" CHECK ("audience" in ('all', 'selected'))
);

-- The tenants chosen for a pack whose audience is 'selected'. Kept when the audience goes back to
-- 'all', so limiting it again starts from the same choice.
CREATE TABLE IF NOT EXISTS industry_pack_tenants (
  "pack_id" text NOT NULL REFERENCES industry_pack_access("pack_id") ON DELETE CASCADE,
  "organization_id" text NOT NULL REFERENCES "organization"("id") ON DELETE CASCADE,
  "granted_by" text NOT NULL,
  "granted_at" timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY ("pack_id", "organization_id")
);
CREATE INDEX IF NOT EXISTS "industry_pack_tenants_org_idx" ON industry_pack_tenants ("organization_id");

GRANT SELECT, INSERT, UPDATE, DELETE ON industry_pack_access TO app_rls;
REVOKE TRUNCATE ON industry_pack_access FROM app_rls;
GRANT SELECT, INSERT, UPDATE, DELETE ON industry_pack_tenants TO app_rls;
REVOKE TRUNCATE ON industry_pack_tenants FROM app_rls;
