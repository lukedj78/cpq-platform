-- The tables the last R1 screens keep their data in, in one migration (Luca's choice of 2026-12-24). Only new tables:
-- no existing table, row or policy changes, and the code that ran before them keeps working.

-- Board C9: the addresses an organization had before. The widgets and links made with one keep opening.
-- changed_by: the member who changed it. Anyone may read them, as the address itself (the widget has no session); only the organization writes its own.
CREATE TABLE IF NOT EXISTS "organization_slugs" (
	"slug" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL REFERENCES "organization"("id") ON DELETE CASCADE,
	"changed_by" text NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "organization_slugs_org_idx" ON "organization_slugs" ("organization_id");--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON organization_slugs TO app_rls;--> statement-breakpoint
REVOKE UPDATE, TRUNCATE ON organization_slugs FROM app_rls;--> statement-breakpoint
ALTER TABLE organization_slugs ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE organization_slugs FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS anyone_reads ON organization_slugs;--> statement-breakpoint
CREATE POLICY anyone_reads ON organization_slugs FOR SELECT USING (true);--> statement-breakpoint
DROP POLICY IF EXISTS own_insert ON organization_slugs;--> statement-breakpoint
CREATE POLICY own_insert ON organization_slugs FOR INSERT
  WITH CHECK (organization_id = current_setting('app.organization', true));--> statement-breakpoint
DROP POLICY IF EXISTS own_delete ON organization_slugs;--> statement-breakpoint
CREATE POLICY own_delete ON organization_slugs FOR DELETE
  USING (organization_id = current_setting('app.organization', true));--> statement-breakpoint

-- Boards C20 and C30: an industry pack installed, or taken away, by the organization. No row: installed when a
-- product of the organization started from it.
CREATE TABLE IF NOT EXISTS "organization_packs" (
	"organization_id" text NOT NULL,
	"pack_id" text NOT NULL,
	"version" integer NOT NULL,
	"installed" boolean DEFAULT true NOT NULL,
	"updated_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	PRIMARY KEY ("organization_id", "pack_id")
);--> statement-breakpoint

-- Board C21: what a person is told in the app; one row a person.
CREATE TABLE IF NOT EXISTS "notifications" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
	"kind" text NOT NULL,
	-- What it is about: names and ids the page puts in its own words, in the reader's language.
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	-- The same thing is told once: a second one with the same key is dropped.
	"dedupe_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone,
	-- Done by someone (a review approved): it leaves "Da fare".
	"done_at" timestamp with time zone,
	CONSTRAINT "notifications_dedupe_uq" UNIQUE ("organization_id", "user_id", "dedupe_key")
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "notifications_person_idx" ON "notifications" ("organization_id", "user_id", "created_at" DESC);--> statement-breakpoint

-- Board C22: where each event reaches a person. No row: the platform's default for that event.
CREATE TABLE IF NOT EXISTS "notification_preferences" (
	"organization_id" text NOT NULL,
	"user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
	"kind" text NOT NULL,
	"in_app" boolean NOT NULL,
	"email" boolean NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	PRIMARY KEY ("organization_id", "user_id", "kind")
);--> statement-breakpoint

-- Board E6: every run of a product's test cases, on a draft or a published version.
CREATE TABLE IF NOT EXISTS "model_test_runs" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"product_id" text NOT NULL,
	"number" integer NOT NULL,
	"target" text NOT NULL,
	"target_number" integer NOT NULL,
	"document_sha256" text NOT NULL,
	"passed" integer NOT NULL,
	"total" integer NOT NULL,
	"duration_ms" integer NOT NULL,
	-- Each case's name, outcome and what differed, as the run found them.
	"results" jsonb DEFAULT '[]'::jsonb NOT NULL,
	-- Why it ran: someone pressed the button, or a review or a publication asked for it.
	"reason" text NOT NULL,
	"channel" text NOT NULL,
	"started_by" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "model_test_runs_target_ck" CHECK ("target" IN ('draft', 'version')),
	CONSTRAINT "model_test_runs_product_number_uq" UNIQUE ("organization_id", "product_id", "number"),
	CONSTRAINT "model_test_runs_product_fk" FOREIGN KEY ("organization_id", "product_id")
		REFERENCES "products"("organization_id", "id") ON DELETE CASCADE
);--> statement-breakpoint

-- Board C28: each attempt of a webhook delivery, with the start of what the other system answered.
CREATE TABLE IF NOT EXISTS "webhook_delivery_attempts" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"delivery_id" text NOT NULL REFERENCES "webhook_deliveries"("id") ON DELETE CASCADE,
	"attempt" integer NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"response_status" integer,
	"response_body" text,
	"error" text,
	"duration_ms" integer NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "webhook_delivery_attempts_delivery_idx" ON "webhook_delivery_attempts" ("organization_id", "delivery_id", "at");--> statement-breakpoint

GRANT SELECT, INSERT, UPDATE, DELETE ON organization_packs, notifications, notification_preferences TO app_rls;--> statement-breakpoint
GRANT SELECT, INSERT ON model_test_runs, webhook_delivery_attempts TO app_rls;--> statement-breakpoint
REVOKE UPDATE, DELETE ON model_test_runs, webhook_delivery_attempts FROM app_rls;--> statement-breakpoint
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['organization_packs', 'notifications', 'notification_preferences', 'model_test_runs', 'webhook_delivery_attempts']
  LOOP
    EXECUTE format('REVOKE TRUNCATE ON %I FROM app_rls', t);
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING (organization_id = current_setting(''app.organization'', true)) WITH CHECK (organization_id = current_setting(''app.organization'', true))',
      t);
  END LOOP;
END $$;--> statement-breakpoint

-- Board P12: the emails the platform sent, for its operators. A platform table, read and written only outside any
-- tenant; touched_organization_id only names the tenant an email is about. Never the content: a
-- sign-in code is a credential.
CREATE TABLE IF NOT EXISTS "email_log" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"template" text NOT NULL,
	"recipient" text NOT NULL,
	-- Where it went, when outside production every email goes to the development address.
	"redirected" boolean DEFAULT false NOT NULL,
	"provider_id" text,
	"status" text NOT NULL,
	"error" text,
	"checked_at" timestamp with time zone,
	"touched_organization_id" text
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "email_log_at_idx" ON "email_log" ("at" DESC);--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON email_log TO app_rls;--> statement-breakpoint
REVOKE TRUNCATE ON email_log FROM app_rls;--> statement-breakpoint
ALTER TABLE email_log ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE email_log FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- As tenant_profiles (0035): only outside any tenant. A query inside one sees no address, its own included.
DROP POLICY IF EXISTS platform_only ON email_log;--> statement-breakpoint
CREATE POLICY platform_only ON email_log
  USING (coalesce(current_setting('app.organization', true), '') = '')
  WITH CHECK (coalesce(current_setting('app.organization', true), '') = '');
