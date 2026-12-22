-- ADR 0021: a quote's positions. Each one freezes a configuration as a quote did (selections, evaluation,
-- breakdown, version hash, price list version), with its number in the quote and a quantity. While the quote has no
-- event (a draft), positions can be added, removed and their quantity changed; once sent, they are frozen.
CREATE TABLE IF NOT EXISTS "quote_positions" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"quote_id" text NOT NULL,
	"number" integer NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"configuration_id" text NOT NULL,
	"product_id" text NOT NULL,
	"model_version_id" text NOT NULL,
	"document_sha256" text NOT NULL,
	"title" text NOT NULL,
	"selections" jsonb NOT NULL,
	"evaluation" jsonb NOT NULL,
	"breakdown" jsonb NOT NULL,
	"price_date" date NOT NULL,
	"gross" text NOT NULL,
	"currency" text NOT NULL,
	"price_list_version_id" text,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quote_positions_org_quote_number_uq" UNIQUE ("organization_id", "quote_id", "number"),
	CONSTRAINT "quote_positions_quantity_check" CHECK ("quantity" BETWEEN 1 AND 9999),
	CONSTRAINT "quote_positions_number_check" CHECK ("number" >= 1)
);
--> statement-breakpoint
ALTER TABLE "quote_positions" DROP CONSTRAINT IF EXISTS "quote_positions_quote_fk";--> statement-breakpoint
ALTER TABLE "quote_positions" ADD CONSTRAINT "quote_positions_quote_fk" FOREIGN KEY ("organization_id","quote_id") REFERENCES "public"."quotes"("organization_id","id");--> statement-breakpoint
ALTER TABLE "quote_positions" DROP CONSTRAINT IF EXISTS "quote_positions_configuration_fk";--> statement-breakpoint
ALTER TABLE "quote_positions" ADD CONSTRAINT "quote_positions_configuration_fk" FOREIGN KEY ("organization_id","configuration_id") REFERENCES "public"."configurations"("organization_id","id");--> statement-breakpoint
ALTER TABLE "quote_positions" DROP CONSTRAINT IF EXISTS "quote_positions_product_fk";--> statement-breakpoint
ALTER TABLE "quote_positions" ADD CONSTRAINT "quote_positions_product_fk" FOREIGN KEY ("organization_id","product_id") REFERENCES "public"."products"("organization_id","id");--> statement-breakpoint
ALTER TABLE "quote_positions" DROP CONSTRAINT IF EXISTS "quote_positions_version_fk";--> statement-breakpoint
ALTER TABLE "quote_positions" ADD CONSTRAINT "quote_positions_version_fk" FOREIGN KEY ("organization_id","model_version_id") REFERENCES "public"."model_versions"("organization_id","id");--> statement-breakpoint
ALTER TABLE "quote_positions" DROP CONSTRAINT IF EXISTS "quote_positions_price_list_version_fk";--> statement-breakpoint
ALTER TABLE "quote_positions" ADD CONSTRAINT "quote_positions_price_list_version_fk" FOREIGN KEY ("organization_id","price_list_version_id") REFERENCES "public"."price_list_versions"("organization_id","id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "quote_positions_quote_idx" ON "quote_positions" ("organization_id", "quote_id", "number");--> statement-breakpoint
-- Every quote issued so far is its own position 1.
INSERT INTO "quote_positions" ("organization_id", "quote_id", "number", "quantity", "configuration_id", "product_id",
  "model_version_id", "document_sha256", "title", "selections", "evaluation", "breakdown", "price_date", "gross",
  "currency", "price_list_version_id", "created_by", "created_at")
SELECT q."organization_id", q."id", 1, 1, q."configuration_id", q."product_id", q."model_version_id",
  q."document_sha256", q."title", q."selections", q."evaluation", q."breakdown", q."price_date", q."gross",
  q."currency", q."price_list_version_id", q."created_by", q."created_at"
FROM "quotes" q
WHERE NOT EXISTS (SELECT 1 FROM "quote_positions" p WHERE p."organization_id" = q."organization_id" AND p."quote_id" = q."id");--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON quote_positions TO app_rls;--> statement-breakpoint
GRANT UPDATE (quantity) ON quote_positions TO app_rls;--> statement-breakpoint
REVOKE TRUNCATE ON quote_positions FROM app_rls;--> statement-breakpoint
ALTER TABLE quote_positions ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE quote_positions FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS tenant_isolation ON quote_positions;--> statement-breakpoint
CREATE POLICY tenant_isolation ON quote_positions
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));--> statement-breakpoint
-- A draft only: a position is added, changed or removed while its quote has no event. Restrictive, so it narrows
-- the tenant policy rather than widening it.
DROP POLICY IF EXISTS draft_only_insert ON quote_positions;--> statement-breakpoint
CREATE POLICY draft_only_insert ON quote_positions AS RESTRICTIVE FOR INSERT
  WITH CHECK (number = 1 OR NOT EXISTS (SELECT 1 FROM quote_events e WHERE e.organization_id = quote_positions.organization_id AND e.quote_id = quote_positions.quote_id));--> statement-breakpoint
DROP POLICY IF EXISTS draft_only_update ON quote_positions;--> statement-breakpoint
CREATE POLICY draft_only_update ON quote_positions AS RESTRICTIVE FOR UPDATE
  USING (NOT EXISTS (SELECT 1 FROM quote_events e WHERE e.organization_id = quote_positions.organization_id AND e.quote_id = quote_positions.quote_id));--> statement-breakpoint
DROP POLICY IF EXISTS draft_only_delete ON quote_positions;--> statement-breakpoint
CREATE POLICY draft_only_delete ON quote_positions AS RESTRICTIVE FOR DELETE
  USING (number > 1 AND NOT EXISTS (SELECT 1 FROM quote_events e WHERE e.organization_id = quote_positions.organization_id AND e.quote_id = quote_positions.quote_id));
--> statement-breakpoint
-- Board G13's extra items (F5.2.5): transport, fitting, a free line. Each is an amount the seller writes, in minor
-- units, times a quantity, with the VAT of the quote's first position. Draft only, like the positions.
CREATE TABLE IF NOT EXISTS "quote_extras" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"quote_id" text NOT NULL,
	"number" integer NOT NULL,
	"label" text NOT NULL,
	"detail" text,
	"quantity" integer DEFAULT 1 NOT NULL,
	"amount" text NOT NULL,
	"vat_basis_points" integer NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quote_extras_org_quote_number_uq" UNIQUE ("organization_id", "quote_id", "number"),
	CONSTRAINT "quote_extras_quantity_check" CHECK ("quantity" BETWEEN 1 AND 9999),
	CONSTRAINT "quote_extras_amount_check" CHECK ("amount" ~ '^-?[0-9]{1,12}$'),
	CONSTRAINT "quote_extras_vat_check" CHECK ("vat_basis_points" BETWEEN 0 AND 10000),
	CONSTRAINT "quote_extras_label_check" CHECK (length("label") BETWEEN 1 AND 200)
);
--> statement-breakpoint
ALTER TABLE "quote_extras" DROP CONSTRAINT IF EXISTS "quote_extras_quote_fk";--> statement-breakpoint
ALTER TABLE "quote_extras" ADD CONSTRAINT "quote_extras_quote_fk" FOREIGN KEY ("organization_id","quote_id") REFERENCES "public"."quotes"("organization_id","id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "quote_extras_quote_idx" ON "quote_extras" ("organization_id", "quote_id", "number");--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON quote_extras TO app_rls;--> statement-breakpoint
REVOKE UPDATE, TRUNCATE ON quote_extras FROM app_rls;--> statement-breakpoint
ALTER TABLE quote_extras ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE quote_extras FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS tenant_isolation ON quote_extras;--> statement-breakpoint
CREATE POLICY tenant_isolation ON quote_extras
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));--> statement-breakpoint
DROP POLICY IF EXISTS draft_only_insert ON quote_extras;--> statement-breakpoint
CREATE POLICY draft_only_insert ON quote_extras AS RESTRICTIVE FOR INSERT
  WITH CHECK (NOT EXISTS (SELECT 1 FROM quote_events e WHERE e.organization_id = quote_extras.organization_id AND e.quote_id = quote_extras.quote_id));--> statement-breakpoint
DROP POLICY IF EXISTS draft_only_delete ON quote_extras;--> statement-breakpoint
CREATE POLICY draft_only_delete ON quote_extras AS RESTRICTIVE FOR DELETE
  USING (NOT EXISTS (SELECT 1 FROM quote_events e WHERE e.organization_id = quote_extras.organization_id AND e.quote_id = quote_extras.quote_id));
