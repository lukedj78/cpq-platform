import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/*
 * Product models (Fetta A, ADR 0004). Every table carries organization_id and is filtered by RLS
 * (migrations/0004_rls_models.sql). Foreign keys include organization_id: Postgres checks foreign
 * keys without RLS, so a plain key would let a tenant point at another tenant's row by id.
 */

const id = () => text("id").primaryKey().default(sql`gen_random_uuid()::text`);
const org = () => text("organization_id").notNull();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

/**
 * A configurator: one product line of a tenant (Pergole, Serramenti, Mobili), started from an Industry
 * Pack's sector (ADR 0011) or from nothing. The seller and the widget open it with all its products.
 */
export const configurators = pgTable(
  "configurators",
  {
    id: id(),
    organizationId: org(),
    name: text("name").notNull(),
    /** The Industry Pack sector its products start from (`tende-pergole`, `serramenti`); null: from scratch. */
    sector: text("sector"),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
    /** Archived (board D47, migration 0028): out of the lists, the product choice and the widget; restorable. */
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    archivedBy: text("archived_by"),
  },
  (t) => [
    unique("configurators_org_id_uq").on(t.organizationId, t.id),
    unique("configurators_org_name_uq").on(t.organizationId, t.name),
  ],
);

/** A configurable product of a tenant, in one configurator. `key` is the model id the engine sees (snake_case). */
export const products = pgTable(
  "products",
  {
    id: id(),
    organizationId: org(),
    configuratorId: text("configurator_id").notNull(),
    key: text("key").notNull(),
    name: text("name").notNull(),
    /** The industry pack version the product started from, "<pack>@<version>" (migration 0014). */
    sourcePack: text("source_pack"),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
    /** Archived (board D22, migration 0028): out of the lists, the product choice and the widget; restorable. */
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    archivedBy: text("archived_by"),
  },
  (t) => [
    unique("products_org_id_uq").on(t.organizationId, t.id),
    unique("products_org_key_uq").on(t.organizationId, t.key),
    foreignKey({
      columns: [t.organizationId, t.configuratorId],
      foreignColumns: [configurators.organizationId, configurators.id],
    }),
    index("products_configurator_idx").on(t.organizationId, t.configuratorId),
  ],
);

/**
 * A published version: immutable. The application role may only SELECT and INSERT it
 * (no UPDATE or DELETE grant), so "immutable" holds even against a bug in the services.
 * `document` is the DraftDocument (model + price lists) exactly as the engine checked it.
 */
export const modelVersions = pgTable(
  "model_versions",
  {
    id: id(),
    organizationId: org(),
    productId: text("product_id").notNull(),
    number: integer("number").notNull(),
    document: jsonb("document").notNull(),
    documentSha256: text("document_sha256").notNull(),
    note: text("note"),
    approvedBy: text("approved_by").notNull(),
    publishedBy: text("published_by").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("model_versions_org_id_uq").on(t.organizationId, t.id),
    unique("model_versions_product_number_uq").on(t.productId, t.number),
    foreignKey({ columns: [t.organizationId, t.productId], foreignColumns: [products.organizationId, products.id] }),
  ],
);

/**
 * A published version deprecated from a day on (board D28): new configurations may no longer use it, the ones saved on
 * it keep working. A row of its own, so the version itself stays immutable; one per version.
 */
export const modelVersionDeprecations = pgTable(
  "model_version_deprecations",
  {
    id: id(),
    organizationId: org(),
    versionId: text("version_id").notNull(),
    fromDate: date("from_date", { mode: "string" }).notNull(),
    replacedBy: text("replaced_by").notNull(),
    notify: boolean("notify").notNull().default(true),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("model_version_deprecations_version_uq").on(t.organizationId, t.versionId),
    foreignKey({
      columns: [t.organizationId, t.versionId],
      foreignColumns: [modelVersions.organizationId, modelVersions.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.replacedBy],
      foreignColumns: [modelVersions.organizationId, modelVersions.id],
    }),
    check("model_version_deprecations_other_ck", sql`${t.versionId} <> ${t.replacedBy}`),
  ],
);

/**
 * The open draft of a product: one at a time. `baseDocument` is where the changeset starts
 * (empty, or a published version); `document` is base + commands, kept so reads do not replay.
 */
export const modelDrafts = pgTable(
  "model_drafts",
  {
    id: id(),
    organizationId: org(),
    productId: text("product_id").notNull(),
    /** Draft #N, numbered across the workspace like pull requests; publishing opens the next one. */
    number: integer("number").notNull(),
    baseVersionId: text("base_version_id"),
    baseDocument: jsonb("base_document").notNull(),
    document: jsonb("document").notNull(),
    status: text("status", { enum: ["editing", "in_review", "approved"] })
      .notNull()
      .default("editing"),
    reviewRequestedBy: text("review_requested_by"),
    approvedBy: text("approved_by"),
    /** "<pack>@<version>" while the draft carries an update from the pack (D46); publishing makes it the product's source. */
    packUpdate: text("pack_update"),
    /** Commands undo took off, newest last (F1.8.4): redo puts them back; a new change empties the list. */
    redo: jsonb("redo")
      .$type<{ command: unknown; channel: "ui" | "eve" | "mcp" | "pack"; authorId: string }[]>()
      .notNull()
      .default([]),
    updatedBy: text("updated_by").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("model_drafts_org_id_uq").on(t.organizationId, t.id),
    uniqueIndex("model_drafts_one_per_product").on(t.productId),
    unique("model_drafts_org_number_uq").on(t.organizationId, t.number),
    foreignKey({ columns: [t.organizationId, t.productId], foreignColumns: [products.organizationId, products.id] }),
    foreignKey({
      columns: [t.organizationId, t.baseVersionId],
      foreignColumns: [modelVersions.organizationId, modelVersions.id],
    }),
    check("model_drafts_status_ck", sql`${t.status} in ('editing', 'in_review', 'approved')`),
  ],
);

/** The command log of a draft (ADR 0004): who changed what, from which channel. Undo removes the last one. */
export const modelDraftCommands = pgTable(
  "model_draft_commands",
  {
    id: id(),
    organizationId: org(),
    draftId: text("draft_id").notNull(),
    seq: integer("seq").notNull(),
    command: jsonb("command").notNull(),
    authorId: text("author_id").notNull(),
    channel: text("channel", { enum: ["ui", "eve", "mcp", "pack"] }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique("model_draft_commands_draft_seq_uq").on(t.draftId, t.seq),
    foreignKey({
      columns: [t.organizationId, t.draftId],
      foreignColumns: [modelDrafts.organizationId, modelDrafts.id],
    }).onDelete("cascade"),
    check("model_draft_commands_channel_ck", sql`${t.channel} in ('ui', 'eve', 'mcp', 'pack')`),
  ],
);

/** Test Studio (Fetta A step 4): a selection and what the engine must answer for it. */
export const modelTestCases = pgTable(
  "model_test_cases",
  {
    id: id(),
    organizationId: org(),
    productId: text("product_id").notNull(),
    name: text("name").notNull(),
    selections: jsonb("selections").notNull(),
    expectation: jsonb("expectation").notNull(),
    updatedBy: text("updated_by").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("model_test_cases_product_idx").on(t.productId),
    foreignKey({
      columns: [t.organizationId, t.productId],
      foreignColumns: [products.organizationId, products.id],
    }).onDelete("cascade"),
  ],
);
