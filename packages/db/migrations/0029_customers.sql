-- Customers (F5.3.1, boards G6, G7 and G17): the companies and people an organization quotes, by hand or from its
-- site. Tenant table under RLS (ADR 0005). A configuration may name its customer, so the engine can pick the price
-- list meant for them (price.ts, customerId); a quote freezes the customer its configuration had when it was issued.
-- Nullable columns: configurations and quotes made before stay as they are, without a customer.
CREATE TABLE IF NOT EXISTS "customers" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"vat_number" text,
	"tax_code" text,
	"email" text,
	"phone" text,
	"address" text,
	"city" text,
	"postal_code" text,
	"sector" text,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "customers_org_id_uq" UNIQUE ("organization_id", "id"),
	CONSTRAINT "customers_kind_ck" CHECK ("kind" IN ('company', 'person'))
);
CREATE INDEX IF NOT EXISTS "customers_org_name_idx" ON "customers" ("organization_id", "name");

GRANT SELECT, INSERT, UPDATE ON customers TO app_rls;
REVOKE DELETE, TRUNCATE ON customers FROM app_rls;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON customers;
CREATE POLICY tenant_isolation ON customers
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));

ALTER TABLE "configurations" ADD COLUMN IF NOT EXISTS "customer_id" text;
ALTER TABLE "quotes" ADD COLUMN IF NOT EXISTS "customer_id" text;
DO $$ BEGIN
  ALTER TABLE "configurations" ADD CONSTRAINT "configurations_customer_fk" FOREIGN KEY ("organization_id", "customer_id")
    REFERENCES "customers"("organization_id", "id");
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "quotes" ADD CONSTRAINT "quotes_customer_fk" FOREIGN KEY ("organization_id", "customer_id")
    REFERENCES "customers"("organization_id", "id");
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS "quotes_org_customer_idx" ON "quotes" ("organization_id", "customer_id");
