CREATE TABLE "configurations" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"number" integer NOT NULL,
	"name" text NOT NULL,
	"product_id" text NOT NULL,
	"model_version_id" text NOT NULL,
	"selections" jsonb NOT NULL,
	"status" text NOT NULL,
	"gross" text,
	"currency" text,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "configurations_org_id_uq" UNIQUE("organization_id","id"),
	CONSTRAINT "configurations_org_number_uq" UNIQUE("organization_id","number")
);
--> statement-breakpoint
ALTER TABLE "configurations" ADD CONSTRAINT "configurations_organization_id_product_id_products_organization_id_id_fk" FOREIGN KEY ("organization_id","product_id") REFERENCES "public"."products"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "configurations" ADD CONSTRAINT "configurations_organization_id_model_version_id_model_versions_organization_id_id_fk" FOREIGN KEY ("organization_id","model_version_id") REFERENCES "public"."model_versions"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "configurations_org_updated_idx" ON "configurations" USING btree ("organization_id","updated_at");