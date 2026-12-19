CREATE TABLE "quotes" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"number" integer NOT NULL,
	"configuration_id" text NOT NULL,
	"product_id" text NOT NULL,
	"model_version_id" text NOT NULL,
	"document_sha256" text NOT NULL,
	"issuer" jsonb NOT NULL,
	"title" text NOT NULL,
	"selections" jsonb NOT NULL,
	"evaluation" jsonb NOT NULL,
	"breakdown" jsonb NOT NULL,
	"price_date" date NOT NULL,
	"gross" text NOT NULL,
	"currency" text NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quotes_org_id_uq" UNIQUE("organization_id","id"),
	CONSTRAINT "quotes_org_number_uq" UNIQUE("organization_id","number")
);
--> statement-breakpoint
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_organization_id_configuration_id_configurations_organization_id_id_fk" FOREIGN KEY ("organization_id","configuration_id") REFERENCES "public"."configurations"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_organization_id_product_id_products_organization_id_id_fk" FOREIGN KEY ("organization_id","product_id") REFERENCES "public"."products"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_organization_id_model_version_id_model_versions_organization_id_id_fk" FOREIGN KEY ("organization_id","model_version_id") REFERENCES "public"."model_versions"("organization_id","id") ON DELETE no action ON UPDATE no action;