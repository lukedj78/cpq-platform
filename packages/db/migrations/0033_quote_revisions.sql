-- ADR 0022: a quote revision is a new quotes row with the same number and the next revision. Existing quotes are
-- revision 1; the rows of earlier revisions are never changed.
ALTER TABLE "quotes" ADD COLUMN IF NOT EXISTS "revision" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "quotes" ADD COLUMN IF NOT EXISTS "revision_note" text;--> statement-breakpoint
ALTER TABLE "quotes" DROP CONSTRAINT IF EXISTS "quotes_revision_check";--> statement-breakpoint
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_revision_check" CHECK ("revision" BETWEEN 1 AND 999);--> statement-breakpoint
ALTER TABLE "quotes" DROP CONSTRAINT IF EXISTS "quotes_revision_note_check";--> statement-breakpoint
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_revision_note_check" CHECK ("revision_note" IS NULL OR char_length("revision_note") BETWEEN 1 AND 300);--> statement-breakpoint
ALTER TABLE "quotes" DROP CONSTRAINT IF EXISTS "quotes_org_number_revision_uq";--> statement-breakpoint
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_org_number_revision_uq" UNIQUE ("organization_id", "number", "revision");--> statement-breakpoint
ALTER TABLE "quotes" DROP CONSTRAINT IF EXISTS "quotes_org_number_uq";
