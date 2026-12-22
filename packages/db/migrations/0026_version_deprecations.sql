-- Deprecating a published version (board D28, roadmap F3.5.4). A version stays immutable: the deprecation is a row of
-- its own, one per version, saying from which day new configurations may no longer use it and which version replaces
-- it. Tenant table under RLS (ADR 0005); the foreign keys carry organization_id, as every tenant key does.
CREATE TABLE IF NOT EXISTS "model_version_deprecations" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"version_id" text NOT NULL,
	"from_date" date NOT NULL,
	"replaced_by" text NOT NULL,
	"notify" boolean DEFAULT true NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "model_version_deprecations_version_uq" UNIQUE ("organization_id", "version_id"),
	CONSTRAINT "model_version_deprecations_version_fk" FOREIGN KEY ("organization_id", "version_id")
		REFERENCES "model_versions"("organization_id", "id"),
	CONSTRAINT "model_version_deprecations_replaced_by_fk" FOREIGN KEY ("organization_id", "replaced_by")
		REFERENCES "model_versions"("organization_id", "id"),
	CONSTRAINT "model_version_deprecations_other_ck" CHECK ("version_id" <> "replaced_by")
);

GRANT SELECT, INSERT ON model_version_deprecations TO app_rls;
ALTER TABLE model_version_deprecations ENABLE ROW LEVEL SECURITY;
ALTER TABLE model_version_deprecations FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON model_version_deprecations;
CREATE POLICY tenant_isolation ON model_version_deprecations
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));
