-- Industry packs loaded as data from the platform console (ADR 0017, boards P6, P9, P27-P30).
-- Platform tables: no organization_id, no tenant RLS. Only platform operators write them, through
-- the services; tenants read published versions to start a product from a pack.
-- The rules that keep a pack from breaking the app are also enforced here, below the services:
-- a version that failed validation cannot be published, and a published version never changes.

CREATE TABLE IF NOT EXISTS industry_packs (
  "id" text PRIMARY KEY,
  "name" text NOT NULL,
  "sector" text NOT NULL,
  "created_by" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "industry_packs_id_ck" CHECK ("id" ~ '^[a-z][a-z0-9-]*$')
);

CREATE TABLE IF NOT EXISTS industry_pack_versions (
  "id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
  "pack_id" text NOT NULL REFERENCES industry_packs("id"),
  "version" integer NOT NULL,
  -- The uploaded files, name -> text, exactly as received.
  "files" jsonb NOT NULL,
  "files_sha256" text NOT NULL,
  -- validatePack's report, and the draft each product gives a tenant (only when the report is ok).
  "report" jsonb NOT NULL,
  "products" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "engine_version" text NOT NULL,
  "validated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "duration_ms" integer,
  "status" text DEFAULT 'draft' NOT NULL,
  "uploaded_by" text NOT NULL,
  "uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
  "published_by" text,
  "published_at" timestamp with time zone,
  "warnings_confirmed" boolean DEFAULT false NOT NULL,
  "withdrawn_by" text,
  "withdrawn_at" timestamp with time zone,
  "withdraw_reason" text,
  CONSTRAINT "industry_pack_versions_pack_version_uq" UNIQUE ("pack_id", "version"),
  CONSTRAINT "industry_pack_versions_version_ck" CHECK ("version" >= 1),
  CONSTRAINT "industry_pack_versions_status_ck" CHECK ("status" in ('draft', 'published', 'withdrawn')),
  -- Only a version whose report has no error can ever leave draft.
  CONSTRAINT "industry_pack_versions_ok_ck" CHECK ("status" = 'draft' OR ("report"->>'ok')::boolean IS TRUE),
  CONSTRAINT "industry_pack_versions_published_ck" CHECK ("status" = 'draft' OR ("published_by" IS NOT NULL AND "published_at" IS NOT NULL)),
  CONSTRAINT "industry_pack_versions_withdrawn_ck" CHECK ("status" <> 'withdrawn' OR ("withdrawn_by" IS NOT NULL AND "withdrawn_at" IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS "industry_pack_versions_status_idx" ON industry_pack_versions ("status", "pack_id");

-- A published or withdrawn version keeps its content forever; the only change left is
-- published -> withdrawn. Drafts can be replaced (a corrected upload) or deleted.
CREATE OR REPLACE FUNCTION industry_pack_versions_guard() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'draft' THEN
      RAISE EXCEPTION 'industry pack version %/% is %: it cannot be deleted', OLD.pack_id, OLD.version, OLD.status;
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.status = 'draft' THEN
    RETURN NEW;
  END IF;
  IF NEW.pack_id <> OLD.pack_id OR NEW.version <> OLD.version OR NEW.files <> OLD.files
     OR NEW.files_sha256 <> OLD.files_sha256 OR NEW.report <> OLD.report OR NEW.products <> OLD.products
     OR NEW.engine_version <> OLD.engine_version OR NEW.published_by IS DISTINCT FROM OLD.published_by
     OR NEW.published_at IS DISTINCT FROM OLD.published_at THEN
    RAISE EXCEPTION 'industry pack version %/% is %: its content cannot change', OLD.pack_id, OLD.version, OLD.status;
  END IF;
  IF NOT (NEW.status = OLD.status OR (OLD.status = 'published' AND NEW.status = 'withdrawn')) THEN
    RAISE EXCEPTION 'industry pack version %/%: % -> % is not allowed', OLD.pack_id, OLD.version, OLD.status, NEW.status;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS industry_pack_versions_guard ON industry_pack_versions;
CREATE TRIGGER industry_pack_versions_guard
  BEFORE UPDATE OR DELETE ON industry_pack_versions
  FOR EACH ROW EXECUTE FUNCTION industry_pack_versions_guard();

GRANT SELECT, INSERT, UPDATE, DELETE ON industry_packs TO app_rls;
REVOKE TRUNCATE ON industry_packs FROM app_rls;
GRANT SELECT, INSERT, UPDATE, DELETE ON industry_pack_versions TO app_rls;
REVOKE TRUNCATE ON industry_pack_versions FROM app_rls;

-- Which pack version a tenant product started from: "<pack id>@<version>", null for other products.
ALTER TABLE products ADD COLUMN IF NOT EXISTS "source_pack" text;

-- Which tenants started products from which pack version (boards P6, P9). products is behind
-- tenant RLS, so this walks the organizations and reads each one as that tenant, the same way the
-- services do: it returns ids only, never a tenant's product data.
CREATE OR REPLACE FUNCTION industry_pack_usage() RETURNS TABLE ("source" text, "organization_id" text)
LANGUAGE plpgsql AS $$
DECLARE
  o record;
  prev text := current_setting('app.organization', true);
BEGIN
  FOR o IN SELECT "id" FROM "organization" ORDER BY "id" LOOP
    PERFORM set_config('app.organization', o."id", true);
    RETURN QUERY SELECT DISTINCT p."source_pack", o."id" FROM products p WHERE p."source_pack" IS NOT NULL;
  END LOOP;
  PERFORM set_config('app.organization', coalesce(prev, ''), true);
END;
$$;
GRANT EXECUTE ON FUNCTION industry_pack_usage() TO app_rls;
