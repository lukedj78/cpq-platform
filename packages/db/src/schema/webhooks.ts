import { sql } from "drizzle-orm";
import { boolean, foreignKey, index, integer, jsonb, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";

/*
 * Webhooks (F6.4, board C6): signed events to the organization's own systems (an ERP, Zapier, Make).
 * RLS in migrations/0023_webhooks.sql. Deliveries are an outbox: the service that changes something writes
 * the delivery in the same tenant transaction, so an event exists if and only if the change committed.
 */

export type WebhookEventType = "request.created" | "quote.created" | "quote.accepted" | "model.published";
export type WebhookDeliveryStatus = "pending" | "delivered" | "failed";

/** One endpoint of an organization: where to send, which events, and the secret the signature uses. */
export const webhookEndpoints = pgTable(
  "webhook_endpoints",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    organizationId: text("organization_id").notNull(),
    url: text("url").notNull(),
    description: text("description"),
    events: text("events").array().$type<WebhookEventType[]>().notNull(),
    /** Standard Webhooks secret, `whsec_<base64>`: needed in clear to sign, readable only by the tenant. */
    secret: text("secret").notNull(),
    enabled: boolean("enabled").notNull().default(true),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("webhook_endpoints_org_id_uq").on(t.organizationId, t.id)],
);

/** One event for one endpoint: the exact body sent, and how its delivery went. */
export const webhookDeliveries = pgTable(
  "webhook_deliveries",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    organizationId: text("organization_id").notNull(),
    endpointId: text("endpoint_id").notNull(),
    /** The event's id (`webhook-id` header): the same for every endpoint and every retry, for deduplication. */
    eventId: text("event_id").notNull(),
    eventType: text("event_type").$type<WebhookEventType>().notNull(),
    payload: jsonb("payload").notNull(),
    status: text("status").$type<WebhookDeliveryStatus>().notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).notNull().defaultNow(),
    lastResponseStatus: integer("last_response_status"),
    lastError: text("last_error"),
    lastDurationMs: integer("last_duration_ms"),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("webhook_deliveries_org_created_idx").on(t.organizationId, t.createdAt),
    index("webhook_deliveries_due_idx").on(t.status, t.nextAttemptAt),
    foreignKey({
      columns: [t.organizationId, t.endpointId],
      foreignColumns: [webhookEndpoints.organizationId, webhookEndpoints.id],
    }).onDelete("cascade"),
  ],
);
