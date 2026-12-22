-- Organization price lists (ADR 0020, boards D30, D31; F5.1.5, F5.1.6): the terms a product's price is sold at,
-- outside the model version. `price_lists` holds what is being edited; each save publishes an immutable version in
-- `price_list_versions` (insert and read only for the app role), whose document the engine applies. A customer may
-- have a list of their own (G7, G17); a quote records the version it was priced with, to stay reproducible.
-- New tables and nullable columns only: nothing existing changes, and without a list the product's own price applies.
CREATE TABLE IF NOT EXISTS "price_lists" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"name" text NOT NULL,
	"base_list_id" text,
	"basis_points" integer DEFAULT 0 NOT NULL,
	"currency" text DEFAULT 'EUR' NOT NULL,
	"rate_numerator" integer,
	"rate_denominator" integer,
	"rounding" text DEFAULT 'halfUp' NOT NULL,
	"vat_basis_points" integer DEFAULT 2200 NOT NULL,
	"audience" text DEFAULT 'everyone' NOT NULL,
	"valid_from" date,
	"valid_to" date,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "price_lists_org_id_uq" UNIQUE ("organization_id", "id"),
	CONSTRAINT "price_lists_org_name_uq" UNIQUE ("organization_id", "name"),
	CONSTRAINT "price_lists_rounding_ck" CHECK ("rounding" IN ('halfUp', 'halfEven')),
	CONSTRAINT "price_lists_audience_ck" CHECK ("audience" IN ('everyone', 'assigned')),
	CONSTRAINT "price_lists_rate_ck" CHECK (("rate_numerator" IS NULL) = ("rate_denominator" IS NULL)),
	CONSTRAINT "price_lists_base_fk" FOREIGN KEY ("organization_id", "base_list_id")
		REFERENCES "price_lists"("organization_id", "id")
);

CREATE TABLE IF NOT EXISTS "price_list_versions" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"price_list_id" text NOT NULL,
	"version" integer NOT NULL,
	"document" jsonb NOT NULL,
	"published_by" text NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "price_list_versions_org_id_uq" UNIQUE ("organization_id", "id"),
	CONSTRAINT "price_list_versions_number_uq" UNIQUE ("organization_id", "price_list_id", "version"),
	CONSTRAINT "price_list_versions_list_fk" FOREIGN KEY ("organization_id", "price_list_id")
		REFERENCES "price_lists"("organization_id", "id")
);

GRANT SELECT, INSERT, UPDATE ON price_lists TO app_rls;
REVOKE DELETE, TRUNCATE ON price_lists FROM app_rls;
GRANT SELECT, INSERT ON price_list_versions TO app_rls;
REVOKE UPDATE, DELETE, TRUNCATE ON price_list_versions FROM app_rls;
ALTER TABLE price_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_lists FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON price_lists;
CREATE POLICY tenant_isolation ON price_lists
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));
ALTER TABLE price_list_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_list_versions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON price_list_versions;
CREATE POLICY tenant_isolation ON price_list_versions
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));

ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "price_list_id" text;
ALTER TABLE "quotes" ADD COLUMN IF NOT EXISTS "price_list_version_id" text;
DO $$ BEGIN
  ALTER TABLE "customers" ADD CONSTRAINT "customers_price_list_fk" FOREIGN KEY ("organization_id", "price_list_id")
    REFERENCES "price_lists"("organization_id", "id");
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "quotes" ADD CONSTRAINT "quotes_price_list_version_fk" FOREIGN KEY ("organization_id", "price_list_version_id")
    REFERENCES "price_list_versions"("organization_id", "id");
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
