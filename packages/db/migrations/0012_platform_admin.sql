-- Platform administration (Better Auth admin plugin): a platform role on the user, bans, and the
-- operator behind an impersonated session. Columns match packages/db/src/schema/auth.ts.
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "role" text;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "banned" boolean DEFAULT false;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "ban_reason" text;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "ban_expires" timestamp with time zone;
ALTER TABLE "session" ADD COLUMN IF NOT EXISTS "impersonated_by" text;
