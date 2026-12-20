-- What happened to a quote after it was issued (wireframe G5): sent, accepted, declined. The quote stays immutable;
-- its status is its latest event. Append-only for the application role, isolated per tenant (ADR 0005).
CREATE TABLE IF NOT EXISTS "quote_events" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"quote_id" text NOT NULL,
	"kind" text NOT NULL,
	"by" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "quote_events" DROP CONSTRAINT IF EXISTS "quote_events_organization_id_quote_id_quotes_organization_id_id_fk";--> statement-breakpoint
ALTER TABLE "quote_events" ADD CONSTRAINT "quote_events_organization_id_quote_id_quotes_organization_id_id_fk" FOREIGN KEY ("organization_id","quote_id") REFERENCES "public"."quotes"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_events" DROP CONSTRAINT IF EXISTS "quote_events_kind_check";--> statement-breakpoint
ALTER TABLE "quote_events" ADD CONSTRAINT "quote_events_kind_check" CHECK ("kind" IN ('sent', 'accepted', 'declined'));--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "quote_events_quote_idx" ON "quote_events" ("organization_id", "quote_id", "at");--> statement-breakpoint
GRANT SELECT, INSERT ON quote_events TO app_rls;--> statement-breakpoint
REVOKE UPDATE, DELETE, TRUNCATE ON quote_events FROM app_rls;--> statement-breakpoint
ALTER TABLE quote_events ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE quote_events FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS tenant_isolation ON quote_events;--> statement-breakpoint
CREATE POLICY tenant_isolation ON quote_events
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));
