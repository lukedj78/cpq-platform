-- Configurators (Luca, 20 Dec 2026): a tenant has one or more product lines (Pergole, Serramenti, Mobili), each
-- started from an Industry Pack sector, and every product belongs to one. Engine, versions, configurations and
-- quotes stay per product.
CREATE TABLE IF NOT EXISTS "configurators" (
  "id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
  "organization_id" text NOT NULL,
  "name" text NOT NULL,
  "sector" text,
  "created_by" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "configurators_org_id_uq" UNIQUE("organization_id", "id"),
  CONSTRAINT "configurators_org_name_uq" UNIQUE("organization_id", "name")
);

GRANT SELECT, INSERT, UPDATE, DELETE ON configurators TO app_rls;
ALTER TABLE configurators ENABLE ROW LEVEL SECURITY;
ALTER TABLE configurators FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON configurators;
CREATE POLICY tenant_isolation ON configurators
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));

-- Every product already made goes into one configurator per tenant, named for what it holds.
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "configurator_id" text;

INSERT INTO "configurators" ("organization_id", "name", "created_by")
SELECT DISTINCT ON (p."organization_id") p."organization_id", 'Prodotti', p."created_by"
FROM "products" p
WHERE p."configurator_id" IS NULL
ORDER BY p."organization_id", p."created_at"
ON CONFLICT ("organization_id", "name") DO NOTHING;

UPDATE "products" p
SET "configurator_id" = c."id"
FROM "configurators" c
WHERE p."configurator_id" IS NULL AND c."organization_id" = p."organization_id" AND c."name" = 'Prodotti';

ALTER TABLE "products" ALTER COLUMN "configurator_id" SET NOT NULL;

DO $$ BEGIN
  ALTER TABLE "products" ADD CONSTRAINT "products_organization_id_configurator_id_configurators_organization_id_id_fk"
    FOREIGN KEY ("organization_id", "configurator_id") REFERENCES "public"."configurators"("organization_id", "id")
    ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS "products_configurator_idx" ON "products" USING btree ("organization_id", "configurator_id");
