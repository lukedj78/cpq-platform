-- eve's work for each organization (board F9 «Attività di eve», roadmap F4.1.6) and what it cost (F4.1.5): one row
-- per piece of work (a conversation that changes a draft, documents read, an interview, tests generated), its state,
-- what came of it, and the tokens and cost of the model calls it made. Luca's choice of 2026-12-24: one table for
-- both. Isolated per tenant (ADR 0005). No existing row changes.
CREATE TABLE IF NOT EXISTS "eve_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"product_id" text,
	"status" text NOT NULL,
	"subject" text NOT NULL,
	"result" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"model" text,
	"input_tokens" bigint DEFAULT 0 NOT NULL,
	"output_tokens" bigint DEFAULT 0 NOT NULL,
	"cost_micros" bigint DEFAULT 0 NOT NULL,
	"currency" text DEFAULT 'USD' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "eve_runs_org_updated" ON "eve_runs" ("organization_id", "updated_at" DESC);--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON eve_runs TO app_rls;--> statement-breakpoint
REVOKE DELETE, TRUNCATE ON eve_runs FROM app_rls;--> statement-breakpoint
ALTER TABLE eve_runs ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE eve_runs FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS tenant_isolation ON eve_runs;--> statement-breakpoint
CREATE POLICY tenant_isolation ON eve_runs
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));
