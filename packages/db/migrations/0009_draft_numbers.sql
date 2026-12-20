-- Draft #N (wireframe D1): drafts are numbered across the workspace, like pull requests.
-- Existing drafts are numbered oldest first; publishing a draft opens the next number.
ALTER TABLE "model_drafts" ADD COLUMN IF NOT EXISTS "number" integer;--> statement-breakpoint
UPDATE "model_drafts" d SET "number" = n.rn
  FROM (SELECT id, row_number() OVER (PARTITION BY organization_id ORDER BY updated_at, id) AS rn FROM "model_drafts") n
  WHERE d.id = n.id AND d."number" IS NULL;--> statement-breakpoint
ALTER TABLE "model_drafts" ALTER COLUMN "number" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "model_drafts" DROP CONSTRAINT IF EXISTS "model_drafts_org_number_uq";--> statement-breakpoint
ALTER TABLE "model_drafts" ADD CONSTRAINT "model_drafts_org_number_uq" UNIQUE("organization_id","number");
