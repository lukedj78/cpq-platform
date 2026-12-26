-- What eve draws from a product's documents (roadmap F4.3, F4.5, boards F3, F4): changes to the draft she proposes,
-- one engine command each, and the questions she asks where a document is unclear or silent. A proposal always says
-- where it comes from: `sources` is never empty. A person decides on each; nothing here is in the draft until then.
-- `kind` leaves room for the test cases she proposes (F4.4), `topic` for the interview's questions (F4.7).
-- Isolated per tenant (ADR 0005). No existing row changes.
CREATE TABLE IF NOT EXISTS "eve_questions" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"product_id" text NOT NULL,
	"run_id" text,
	"position" integer NOT NULL,
	"topic" text,
	"question" text NOT NULL,
	"context" text,
	"options" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"sources" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" text DEFAULT 'open' NOT NULL CHECK ("status" IN ('open', 'answered', 'dismissed')),
	"answer" text,
	"answered_by" text,
	"answered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CHECK (("status" = 'answered') = ("answer" IS NOT NULL))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "eve_questions_org_product_position" ON "eve_questions" ("organization_id", "product_id", "position");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "eve_proposals" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"product_id" text NOT NULL,
	"run_id" text,
	"position" integer NOT NULL,
	"kind" text DEFAULT 'change' NOT NULL CHECK ("kind" IN ('change', 'test')),
	"title" text NOT NULL,
	"command" jsonb NOT NULL,
	"sources" jsonb NOT NULL CHECK (jsonb_typeof("sources") = 'array' AND jsonb_array_length("sources") > 0),
	"confidence" text NOT NULL CHECK ("confidence" IN ('high', 'medium', 'low')),
	"conflict" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'open' NOT NULL CHECK ("status" IN ('open', 'accepted', 'rejected')),
	"edited" boolean DEFAULT false NOT NULL,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "eve_proposals_org_product_position" ON "eve_proposals" ("organization_id", "product_id", "position");--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON eve_questions, eve_proposals TO app_rls;--> statement-breakpoint
REVOKE TRUNCATE ON eve_questions, eve_proposals FROM app_rls;--> statement-breakpoint
ALTER TABLE eve_questions ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE eve_questions FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS tenant_isolation ON eve_questions;--> statement-breakpoint
CREATE POLICY tenant_isolation ON eve_questions
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));--> statement-breakpoint
ALTER TABLE eve_proposals ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE eve_proposals FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS tenant_isolation ON eve_proposals;--> statement-breakpoint
CREATE POLICY tenant_isolation ON eve_proposals
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));
