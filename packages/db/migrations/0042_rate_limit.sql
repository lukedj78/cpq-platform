-- Sign-in attempts counted in one place for every server instance (roadmap F2.2.9): Better Auth's rate limit moves
-- from each instance's memory to this table. No organization data: one row per client address and auth path, pruned by
-- Better Auth once its window has passed. Read and written only by the auth layer. No existing row changes.
CREATE TABLE IF NOT EXISTS "rate_limit" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"count" integer NOT NULL,
	"last_request" bigint NOT NULL,
	CONSTRAINT "rate_limit_key_unique" UNIQUE ("key")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "rate_limit_last_request" ON "rate_limit" ("last_request");--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON rate_limit TO app_rls;
