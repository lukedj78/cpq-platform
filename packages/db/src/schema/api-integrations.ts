import { index, integer, jsonb, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";

/*
 * REST API v1 (F6.1): idempotency keys, the shared rate limit, and the external references an ERP writes.
 * RLS in migrations/0034_api_integrations.sql.
 */

/** A write sent with `Idempotency-Key`: its request, and its answer once it has one. Kept a day. */
export const apiIdempotencyKeys = pgTable(
  "api_idempotency_keys",
  {
    organizationId: text("organization_id").notNull(),
    apiKeyId: text("api_key_id").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    /** Method, path and SHA-256 of the body. */
    requestHash: text("request_hash").notNull(),
    /** Null while the first request is still running. */
    responseStatus: integer("response_status"),
    responseBody: jsonb("response_body"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: "api_idempotency_keys_pk", columns: [t.organizationId, t.apiKeyId, t.idempotencyKey] }),
    index("api_idempotency_keys_created_idx").on(t.organizationId, t.createdAt),
  ],
);

/** Requests per key and window, shared by every server. */
export const apiRateWindows = pgTable(
  "api_rate_windows",
  {
    organizationId: text("organization_id").notNull(),
    apiKeyId: text("api_key_id").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ name: "api_rate_windows_pk", columns: [t.organizationId, t.apiKeyId, t.windowStart] })],
);

export type ExternalRefSubject = "quote" | "site_request";

/** What another system calls a quote or a site request, and when it marked it imported (F6.1.6). */
export const externalRefs = pgTable(
  "external_refs",
  {
    organizationId: text("organization_id").notNull(),
    subjectType: text("subject_type").$type<ExternalRefSubject>().notNull(),
    subjectId: text("subject_id").notNull(),
    externalRef: text("external_ref").notNull(),
    /** The API key that wrote it last. */
    apiKeyId: text("api_key_id").notNull(),
    syncedAt: timestamp("synced_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ name: "external_refs_pk", columns: [t.organizationId, t.subjectType, t.subjectId] })],
);
