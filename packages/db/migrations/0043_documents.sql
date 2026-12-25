-- Documents an organization gives eve to read (roadmap F4.2, boards F2, F10, F11): one row per uploaded file, whose
-- bytes live in the private Blob store (pathname), and the passages its conversion to Markdown yields, each with its
-- page and position so every element eve proposes can point back to where it came from. Isolated per tenant
-- (ADR 0005). No existing row changes.
CREATE TABLE IF NOT EXISTS "documents" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"product_id" text,
	"name" text NOT NULL,
	"kind" text DEFAULT 'other' NOT NULL,
	"content_type" text NOT NULL,
	"size_bytes" bigint NOT NULL,
	"pathname" text NOT NULL,
	"markdown_pathname" text,
	"pages" integer,
	"status" text DEFAULT 'uploaded' NOT NULL,
	"error" text,
	"uploaded_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "documents_pathname_unique" UNIQUE ("pathname")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "documents_org_product_created" ON "documents" ("organization_id", "product_id", "created_at" DESC);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "document_passages" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"document_id" text NOT NULL REFERENCES "documents"("id") ON DELETE CASCADE,
	"position" integer NOT NULL,
	"page" integer,
	"heading" text,
	"text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "document_passages_document_position" ON "document_passages" ("document_id", "position");--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON documents, document_passages TO app_rls;--> statement-breakpoint
REVOKE TRUNCATE ON documents, document_passages FROM app_rls;--> statement-breakpoint
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE documents FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS tenant_isolation ON documents;--> statement-breakpoint
CREATE POLICY tenant_isolation ON documents
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));--> statement-breakpoint
ALTER TABLE document_passages ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE document_passages FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY IF EXISTS tenant_isolation ON document_passages;--> statement-breakpoint
CREATE POLICY tenant_isolation ON document_passages
  USING (organization_id = current_setting('app.organization', true))
  WITH CHECK (organization_id = current_setting('app.organization', true));
