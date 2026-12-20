-- Webhooks (F6.4, board C6): signed events to the organization's own systems. Tenant tables under RLS (ADR 0005).
CREATE TABLE IF NOT EXISTS "webhook_endpoints" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"url" text NOT NULL,
	"description" text,
	"events" text[] NOT NULL,
	"secret" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "webhook_endpoints_org_id_uq" UNIQUE ("organization_id", "id"),
	CONSTRAINT "webhook_endpoints_events_ck" CHECK (
		cardinality("events") > 0
		AND "events" <@ ARRAY['request.created', 'quote.created', 'quote.accepted', 'model.published']::text[]
	)
);

CREATE TABLE IF NOT EXISTS "webhook_deliveries" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"endpoint_id" text NOT NULL,
	"event_id" text NOT NULL,
	"event_type" text NOT NULL,
	"payload" jsonb NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_response_status" integer,
	"last_error" text,
	"last_duration_ms" integer,
	"delivered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "webhook_deliveries_status_ck" CHECK ("status" IN ('pending', 'delivered', 'failed')),
	CONSTRAINT "webhook_deliveries_endpoint_fk" FOREIGN KEY ("organization_id", "endpoint_id")
		REFERENCES "webhook_endpoints"("organization_id", "id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "webhook_deliveries_org_created_idx" ON "webhook_deliveries" ("organization_id", "created_at");
CREATE INDEX IF NOT EXISTS "webhook_deliveries_due_idx" ON "webhook_deliveries" ("status", "next_attempt_at");

GRANT SELECT, INSERT, UPDATE, DELETE ON webhook_endpoints, webhook_deliveries TO app_rls;
ALTER TABLE webhook_endpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_endpoints FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON webhook_endpoints;
CREATE POLICY tenant_isolation ON webhook_endpoints
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));
ALTER TABLE webhook_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_deliveries FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON webhook_deliveries;
CREATE POLICY tenant_isolation ON webhook_deliveries
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));

-- The dispatcher runs outside any tenant: it learns only which organizations have deliveries due, never their
-- content, then delivers each organization's inside withTenant. SECURITY DEFINER runs as the owner, past RLS.
CREATE OR REPLACE FUNCTION webhook_due_organizations(at timestamptz, max_rows integer)
RETURNS TABLE (organization_id text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT DISTINCT d.organization_id
  FROM webhook_deliveries d
  WHERE d.status = 'pending' AND d.next_attempt_at <= at
  LIMIT max_rows
$$;
REVOKE ALL ON FUNCTION webhook_due_organizations(timestamptz, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION webhook_due_organizations(timestamptz, integer) TO app_rls;
