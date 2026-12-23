-- Organization data tables (ADR 0023, boards D18, D19, D29; F1.1.10): reference data that rules, formulas and prices
-- read. The organization edits `data_tables`; each product draft keeps the engine's copy of the tables it uses, and
-- publishing freezes it in the version, so the engine never reads this table.
-- A new table only, filled from the tables already in the drafts: nothing existing changes.
CREATE TABLE IF NOT EXISTS "data_tables" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"organization_id" text NOT NULL,
	"name" text NOT NULL,
	"label" text NOT NULL,
	"source_pack" text,
	"columns" jsonb NOT NULL,
	"rows" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "data_tables_org_id_uq" UNIQUE ("organization_id", "id"),
	CONSTRAINT "data_tables_org_name_uq" UNIQUE ("organization_id", "name"),
	CONSTRAINT "data_tables_name_ck" CHECK ("name" ~ '^[a-z][a-z0-9_]*$' AND length("name") <= 64),
	CONSTRAINT "data_tables_label_ck" CHECK (length("label") BETWEEN 1 AND 120),
	CONSTRAINT "data_tables_columns_ck" CHECK (jsonb_typeof("columns") = 'array' AND jsonb_array_length("columns") >= 1),
	CONSTRAINT "data_tables_rows_ck" CHECK (jsonb_typeof("rows") = 'array')
);
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON data_tables TO app_rls;--> statement-breakpoint
REVOKE DELETE, TRUNCATE ON data_tables FROM app_rls;--> statement-breakpoint
ALTER TABLE data_tables ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE data_tables FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS tenant_isolation ON data_tables;--> statement-breakpoint
CREATE POLICY tenant_isolation ON data_tables
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));--> statement-breakpoint
-- The tables already in the drafts, in the organization's form: keys first (text when any key cell is text), then
-- the values as decimals. When two drafts hold the same name, the most recently changed one wins.
INSERT INTO data_tables ("organization_id", "name", "label", "source_pack", "columns", "rows", "created_by", "updated_by")
SELECT DISTINCT ON (d.organization_id, t->>'id')
	d.organization_id,
	t->>'id',
	left(coalesce(nullif(t->>'label', ''), t->>'id'), 120),
	split_part(p.source_pack, '@', 1),
	(
		SELECT coalesce(jsonb_agg(jsonb_build_object(
			'id', k->>'id', 'label', coalesce(k->>'label', k->>'id'), 'key', coalesce(k->>'match', 'exact'),
			'type', CASE WHEN EXISTS (
				SELECT 1 FROM jsonb_array_elements(t->'rows') r WHERE jsonb_typeof(r->'keys'->(ki::int - 1)) = 'string'
			) THEN 'text' ELSE 'decimal' END
		) ORDER BY ki), '[]'::jsonb)
		FROM jsonb_array_elements(t->'keys') WITH ORDINALITY AS kk(k, ki)
	) || (
		SELECT coalesce(jsonb_agg(
			jsonb_build_object('id', c->>'id', 'label', coalesce(c->>'label', c->>'id'), 'type', 'decimal')
			|| CASE WHEN c ? 'unit' THEN jsonb_build_object('unit', c->>'unit') ELSE '{}'::jsonb END
		ORDER BY ci), '[]'::jsonb)
		FROM jsonb_array_elements(t->'columns') WITH ORDINALITY AS cc(c, ci)
	),
	(
		SELECT coalesce(jsonb_agg((r->'keys') || (r->'values') ORDER BY ri), '[]'::jsonb)
		FROM jsonb_array_elements(t->'rows') WITH ORDINALITY AS rr(r, ri)
	),
	d.updated_by,
	d.updated_by
FROM model_drafts d
JOIN products p ON p.organization_id = d.organization_id AND p.id = d.product_id
CROSS JOIN LATERAL jsonb_array_elements(coalesce(d.document->'model'->'tables', '[]'::jsonb)) AS t
WHERE (t->>'id') ~ '^[a-z][a-z0-9_]*$'
ORDER BY d.organization_id, t->>'id', d.updated_at DESC
ON CONFLICT ("organization_id", "name") DO NOTHING;
