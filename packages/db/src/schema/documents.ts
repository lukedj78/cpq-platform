import { bigint, index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/*
 * Documents an organization gives eve to read (roadmap F4.2, boards F2, F10, F11; migrations/0043_documents.sql).
 * The bytes live in the private Blob store under `pathname`; the Markdown conversion under `markdown_pathname`.
 * Passages carry page and position, so every element eve proposes points back to where it came from. Under RLS.
 */
export const documents = pgTable(
  "documents",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    productId: text("product_id"),
    name: text("name").notNull(),
    kind: text("kind").notNull().default("other"),
    contentType: text("content_type").notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    pathname: text("pathname").notNull().unique(),
    markdownPathname: text("markdown_pathname"),
    pages: integer("pages"),
    status: text("status").notNull().default("uploaded"),
    error: text("error"),
    uploadedBy: text("uploaded_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("documents_org_product_created").on(t.organizationId, t.productId, t.createdAt.desc())],
);

export const documentPassages = pgTable(
  "document_passages",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").notNull(),
    documentId: text("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    page: integer("page"),
    heading: text("heading"),
    text: text("text").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("document_passages_document_position").on(t.documentId, t.position)],
);
