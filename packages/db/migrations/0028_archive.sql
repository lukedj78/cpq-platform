-- Archiving a configurator (board D47) or a product (board D22): it leaves the lists, the product choice and the
-- widget, and can be restored. Its configurations, quotes and published versions stay readable, since a quote must
-- stay reproducible. Nullable columns: nothing archived until someone archives it; app_rls already updates both
-- tables (0004, 0013), under the same tenant policies.
ALTER TABLE "configurators" ADD COLUMN IF NOT EXISTS "archived_at" timestamp with time zone;
ALTER TABLE "configurators" ADD COLUMN IF NOT EXISTS "archived_by" text;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "archived_at" timestamp with time zone;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "archived_by" text;
