CREATE TABLE "model_draft_commands" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"draft_id" text NOT NULL,
	"seq" integer NOT NULL,
	"command" jsonb NOT NULL,
	"author_id" text NOT NULL,
	"channel" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "model_draft_commands_draft_seq_uq" UNIQUE("draft_id","seq"),
	CONSTRAINT "model_draft_commands_channel_ck" CHECK ("model_draft_commands"."channel" in ('ui', 'eve', 'mcp'))
);
--> statement-breakpoint
CREATE TABLE "model_drafts" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"product_id" text NOT NULL,
	"base_version_id" text,
	"base_document" jsonb NOT NULL,
	"document" jsonb NOT NULL,
	"status" text DEFAULT 'editing' NOT NULL,
	"review_requested_by" text,
	"approved_by" text,
	"updated_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "model_drafts_org_id_uq" UNIQUE("organization_id","id"),
	CONSTRAINT "model_drafts_status_ck" CHECK ("model_drafts"."status" in ('editing', 'in_review', 'approved'))
);
--> statement-breakpoint
CREATE TABLE "model_test_cases" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"product_id" text NOT NULL,
	"name" text NOT NULL,
	"selections" jsonb NOT NULL,
	"expectation" jsonb NOT NULL,
	"updated_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "model_versions" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"product_id" text NOT NULL,
	"number" integer NOT NULL,
	"document" jsonb NOT NULL,
	"document_sha256" text NOT NULL,
	"note" text,
	"approved_by" text NOT NULL,
	"published_by" text NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "model_versions_org_id_uq" UNIQUE("organization_id","id"),
	CONSTRAINT "model_versions_product_number_uq" UNIQUE("product_id","number")
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "products_org_id_uq" UNIQUE("organization_id","id"),
	CONSTRAINT "products_org_key_uq" UNIQUE("organization_id","key")
);
--> statement-breakpoint
ALTER TABLE "model_draft_commands" ADD CONSTRAINT "model_draft_commands_organization_id_draft_id_model_drafts_organization_id_id_fk" FOREIGN KEY ("organization_id","draft_id") REFERENCES "public"."model_drafts"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "model_drafts" ADD CONSTRAINT "model_drafts_organization_id_product_id_products_organization_id_id_fk" FOREIGN KEY ("organization_id","product_id") REFERENCES "public"."products"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "model_drafts" ADD CONSTRAINT "model_drafts_organization_id_base_version_id_model_versions_organization_id_id_fk" FOREIGN KEY ("organization_id","base_version_id") REFERENCES "public"."model_versions"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "model_test_cases" ADD CONSTRAINT "model_test_cases_organization_id_product_id_products_organization_id_id_fk" FOREIGN KEY ("organization_id","product_id") REFERENCES "public"."products"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "model_versions" ADD CONSTRAINT "model_versions_organization_id_product_id_products_organization_id_id_fk" FOREIGN KEY ("organization_id","product_id") REFERENCES "public"."products"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "model_drafts_one_per_product" ON "model_drafts" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "model_test_cases_product_idx" ON "model_test_cases" USING btree ("product_id");