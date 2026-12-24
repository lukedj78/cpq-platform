/**
 * Webhooks (F6.4, board C6): signed events to the organization's own systems, such as an ERP, Zapier or Make.
 *
 * - `emitEvent` writes one delivery per subscribed endpoint inside the caller's tenant transaction (outbox): the
 *   event exists if and only if the change committed. Its data is the snapshot the engine already computed and the
 *   service stored, never a new calculation (ADR 0012).
 * - `deliverDue` / `deliverOrganization` send the due deliveries, signed with the Standard Webhooks scheme
 *   (https://www.standardwebhooks.com): headers `webhook-id`, `webhook-timestamp`, `webhook-signature`.
 *   A failure is retried with growing pauses; after the last attempt the delivery is failed and stays in the log.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { lookup as dnsLookup } from "node:dns/promises";
import { request as httpsRequest } from "node:https";
import { isIP, type LookupFunction } from "node:net";
import { type Db, schema, type Tx, type WebhookEventType, withTenant } from "@cpq-platform/db";
import { roundDiv } from "@cpq-platform/engine";
import { and, asc, desc, eq, gt, gte, inArray, lte, ne, or, sql } from "drizzle-orm";
import ipaddr from "ipaddr.js";
import { recordAudit } from "./audit.ts";
import { configurationCode } from "./configurations.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { tellByEmail } from "./notice-events.ts";
import { mayAll, notify } from "./notifications.ts";

const {
  configurations,
  modelVersions,
  products,
  quotes,
  siteRequests,
  webhookDeliveries,
  webhookDeliveryAttempts,
  webhookEndpoints,
} = schema;

export const WEBHOOK_EVENTS: readonly WebhookEventType[] = [
  "request.created",
  "quote.created",
  "quote.accepted",
  "model.published",
];

/** Pauses before each retry, in seconds: 1 min, 5 min, 30 min, 2 h, 8 h, 24 h. Then the delivery is failed. */
export const WEBHOOK_RETRY_SECONDS = [60, 300, 1800, 7200, 28800, 86400] as const;
export const WEBHOOK_MAX_ATTEMPTS = WEBHOOK_RETRY_SECONDS.length + 1;
const TIMEOUT_MS = 10_000;
const MAX_ENDPOINTS = 10;
/** How long a claimed delivery is held before another dispatcher may try it again (a crash mid-send). */
const LEASE_SECONDS = 120;

const tenant = <T>(db: Db, ctx: ServiceContext, fn: (tx: Tx) => Promise<T>) =>
  withTenant(db, { organizationId: ctx.organizationId, readOnly: ctx.readOnly === true }, fn);

// ---------------------------------------------------------------------------------------------------------------
// Signature (Standard Webhooks)

/** A new secret: `whsec_` and 32 random bytes in base64. */
export const newWebhookSecret = () => `whsec_${randomBytes(32).toString("base64")}`;

const secretBytes = (secret: string) => Buffer.from(secret.replace(/^whsec_/, ""), "base64");

/** `v1,<base64 HMAC-SHA256 of "<id>.<timestamp>.<body>">`, as the `webhook-signature` header carries it. */
export function signWebhook(secret: string, id: string, timestamp: number, body: string): string {
  const mac = createHmac("sha256", secretBytes(secret)).update(`${id}.${timestamp}.${body}`).digest("base64");
  return `v1,${mac}`;
}

/**
 * What a receiver runs: true when one of the header's signatures matches and the timestamp is within
 * `toleranceSeconds` of `now` (default five minutes), which stops a replay of an old message.
 */
export function verifyWebhook(
  secret: string,
  headers: { id: string; timestamp: string; signature: string },
  body: string,
  now = new Date(),
  toleranceSeconds = 300,
): boolean {
  const ts = Number(headers.timestamp);
  if (!Number.isInteger(ts) || Math.abs(now.getTime() / 1000 - ts) > toleranceSeconds) return false;
  const expected = Buffer.from(signWebhook(secret, headers.id, ts, body));
  return headers.signature.split(" ").some((s) => {
    const got = Buffer.from(s);
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Where we may send: https on a public host (no server-side request forgery into private networks)

/**
 * True for an address that is not on the public internet. Classification comes from ipaddr.js: only its "unicast"
 * range is public. IPv4-mapped IPv6 (::ffff:127.0.0.1, also written ::ffff:7f00:1) is judged as the IPv4 address it
 * carries; NAT64, 6to4, Teredo and the other translation ranges are refused, since they can reach private hosts.
 */
export function isPrivateAddress(address: string): boolean {
  let ip: ipaddr.IPv4 | ipaddr.IPv6;
  try {
    ip = ipaddr.parse(address.replace(/^\[|\]$/g, "").replace(/%.*$/, ""));
  } catch {
    return true;
  }
  if (ip.kind() === "ipv6" && (ip as ipaddr.IPv6).isIPv4MappedAddress()) ip = (ip as ipaddr.IPv6).toIPv4Address();
  return ip.range() !== "unicast";
}

/** The endpoint as stored: https, no credentials, a public host name or address. Throws `invalid` otherwise. */
export function normalizeWebhookUrl(input: string): string {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    throw new ServiceError("invalid", "not a valid URL", { field: "url" });
  }
  if (u.protocol !== "https:") throw new ServiceError("invalid", "the URL must use https", { field: "url" });
  if (u.username || u.password) throw new ServiceError("invalid", "no credentials in the URL", { field: "url" });
  const host = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  const local =
    host === "localhost" || /\.(localhost|local|internal|lan|home\.arpa)$/.test(host) || !host.includes(".");
  if ((isIP(host) && isPrivateAddress(host)) || (!isIP(host) && local))
    throw new ServiceError("invalid", "the URL must point to a public host", { field: "url" });
  u.hash = "";
  return u.toString();
}

export type Lookup = (host: string) => Promise<string[]>;
const defaultLookup: Lookup = async (host) => (await dnsLookup(host, { all: true })).map((a) => a.address);

// ---------------------------------------------------------------------------------------------------------------
// Events

export interface WebhookEvent<T = unknown> {
  id: string;
  type: WebhookEventType | "webhook.test";
  timestamp: string;
  data: T;
}

const listeners = new Set<(organizationId: string) => void>();

/**
 * Called with the organization each time `emitEvent` writes deliveries, still inside the transaction: the app uses
 * it to send them once the response has gone out (an event whose change rolls back is simply not found then).
 */
export function onWebhookEvent(listener: (organizationId: string) => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Writes the event for every enabled endpoint of the tenant that subscribed to it, in the caller's transaction.
 * Returns the event id, or null when nobody listens.
 */
export async function emitEvent(tx: Tx, organizationId: string, type: WebhookEventType, data: unknown) {
  const targets = await tx
    .select({ id: webhookEndpoints.id })
    .from(webhookEndpoints)
    .where(and(eq(webhookEndpoints.enabled, true), sql`${type} = any(${webhookEndpoints.events})`));
  if (targets.length === 0) return null;
  const id = `evt_${randomBytes(12).toString("hex")}`;
  const event: WebhookEvent = { id, type, timestamp: new Date().toISOString(), data };
  await tx
    .insert(webhookDeliveries)
    .values(targets.map((t) => ({ organizationId, endpointId: t.id, eventId: id, eventType: type, payload: event })));
  for (const l of listeners) {
    try {
      l(organizationId);
    } catch {
      // A listener's failure never undoes the change: the cron dispatcher sends the delivery later.
    }
  }
  return id;
}

/** request.created: the end customer's request with the configuration the engine validated and priced. */
export async function siteRequestEventData(tx: Tx, requestId: string) {
  const [r] = await tx
    .select({
      id: siteRequests.id,
      createdAt: siteRequests.createdAt,
      name: siteRequests.name,
      email: siteRequests.email,
      phone: siteRequests.phone,
      postcode: siteRequests.postcode,
      message: siteRequests.message,
      locale: siteRequests.locale,
      configuration: configurations,
      product: { id: products.id, key: products.key, name: products.name },
      version: { id: modelVersions.id, number: modelVersions.number, sha256: modelVersions.documentSha256 },
    })
    .from(siteRequests)
    .innerJoin(configurations, eq(configurations.id, siteRequests.configurationId))
    .innerJoin(products, eq(products.id, configurations.productId))
    .innerJoin(modelVersions, eq(modelVersions.id, configurations.modelVersionId))
    .where(eq(siteRequests.id, requestId));
  if (!r) throw new ServiceError("not_found", "request not found");
  const c = r.configuration;
  return {
    id: r.id,
    created_at: r.createdAt.toISOString(),
    locale: r.locale,
    contact: { name: r.name, email: r.email, phone: r.phone, postcode: r.postcode, message: r.message },
    configuration: {
      id: c.id,
      code: configurationCode(c.number, c.createdAt),
      status: c.status,
      selections: c.selections,
      price: c.gross === null ? null : { gross: c.gross, currency: c.currency },
    },
    product: r.product,
    model_version: { id: r.version.id, number: r.version.number, document_sha256: r.version.sha256 },
  };
}

/** quote.created and quote.accepted: the quote's frozen snapshot, the same the PDF is rendered from. */
export async function quoteEventData(tx: Tx, quoteId: string, code: (n: number, at: Date) => string) {
  const [q] = await tx
    .select({
      quote: quotes,
      product: { id: products.id, key: products.key, name: products.name },
      versionNumber: modelVersions.number,
      configurationNumber: configurations.number,
      configurationCreatedAt: configurations.createdAt,
    })
    .from(quotes)
    .innerJoin(products, eq(products.id, quotes.productId))
    .innerJoin(modelVersions, eq(modelVersions.id, quotes.modelVersionId))
    .innerJoin(configurations, eq(configurations.id, quotes.configurationId))
    .where(eq(quotes.id, quoteId));
  if (!q) throw new ServiceError("not_found", "quote not found");
  const x = q.quote;
  // ADR 0022: every revision keeps the code of its first issue.
  const [first] =
    x.revision > 1
      ? await tx
          .select({ at: quotes.createdAt })
          .from(quotes)
          .where(and(eq(quotes.number, x.number), eq(quotes.revision, 1)))
      : [];
  const positions = await tx
    .select({ gross: schema.quotePositions.gross, quantity: schema.quotePositions.quantity })
    .from(schema.quotePositions)
    .where(eq(schema.quotePositions.quoteId, quoteId));
  const extras = await tx
    .select({
      amount: schema.quoteExtras.amount,
      quantity: schema.quoteExtras.quantity,
      bp: schema.quoteExtras.vatBasisPoints,
    })
    .from(schema.quoteExtras)
    .where(eq(schema.quoteExtras.quoteId, quoteId));
  // An extra item's gross: its net and the VAT on it, rounded half up as the quote rounds it.
  const extrasGross = extras.reduce((n, e) => {
    const net = BigInt(e.amount) * BigInt(e.quantity);
    const vat = roundDiv(net * BigInt(e.bp), 10000n, "halfUp");
    return n + net + vat;
  }, 0n);
  return {
    id: x.id,
    code: code(x.number, first?.at ?? x.createdAt),
    revision: x.revision,
    title: x.title,
    issued_at: x.createdAt.toISOString(),
    price_date: x.priceDate,
    issuer: x.issuer,
    product: q.product,
    model_version: { id: x.modelVersionId, number: q.versionNumber, document_sha256: x.documentSha256 },
    configuration: { id: x.configurationId, code: configurationCode(q.configurationNumber, q.configurationCreatedAt) },
    selections: x.selections,
    breakdown: x.breakdown,
    // ADR 0021: the quote's total is its positions', each gross times its quantity.
    total: {
      gross: (
        (positions.length
          ? positions.reduce((n, r) => n + BigInt(r.gross) * BigInt(r.quantity), 0n)
          : BigInt(x.gross)) + extrasGross
      ).toString(),
      currency: x.currency,
    },
    positions: positions.length || 1,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Delivery

/**
 * Sends one request. `addresses` are the already-checked public addresses of the URL's host: the transport must
 * connect to one of them and must not resolve the host again (a second answer could point inside the network).
 */
export type FetchLike = (
  url: string,
  init: RequestInit,
  addresses: string[],
) => Promise<{ status: number; body?: string }>;

/** How much of an answer is kept, for whoever looks into a delivery (board C28). */
const ANSWER_BYTES = 2000;

/** A `lookup` for node's sockets that answers with the checked addresses, whatever host it is asked about. */
export function pinnedLookup(addresses: string[]): LookupFunction {
  const checked = addresses.filter((a) => !isPrivateAddress(a));
  return (_host, options, callback) => {
    const list = checked.map((address) => ({ address, family: isIP(address) }));
    const [first] = list;
    if (!first) callback(new Error("no public address"), "", 4);
    else if ((options as { all?: boolean }).all) (callback as unknown as (e: null, l: typeof list) => void)(null, list);
    else callback(null, first.address, first.family);
  };
}

/** The default transport: https, connected to the pinned addresses; no redirects followed. */
const pinnedFetch: FetchLike = (url, init, addresses) =>
  new Promise((resolve, reject) => {
    const req = httpsRequest(
      url,
      {
        method: init.method ?? "POST",
        headers: init.headers as Record<string, string>,
        lookup: pinnedLookup(addresses),
        signal: init.signal ?? undefined,
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const chunks: Buffer[] = [];
        let size = 0;
        const done = () => resolve({ status, body: Buffer.concat(chunks).subarray(0, ANSWER_BYTES).toString("utf8") });
        res.on("data", (chunk: Buffer) => {
          chunks.push(chunk);
          size += chunk.length;
          if (size < ANSWER_BYTES) return;
          done();
          res.destroy();
        });
        res.on("end", done);
        // The status has arrived: an answer cut short still counts as it.
        res.on("error", done);
      },
    );
    req.on("error", reject);
    req.end(typeof init.body === "string" ? init.body : undefined);
  });

export interface DeliverOptions {
  now?: Date;
  fetch?: FetchLike;
  lookup?: Lookup;
  /** Only this delivery (board C28 "Riprova ora"). */
  delivery?: string;
  /** At most this many deliveries per organization in one run. */
  limit?: number;
}

type Attempt = { ok: boolean; status: number | null; body: string | null; error: string | null; ms: number };

/** What is sent and what signs it: the same for the same delivery and second, so board C28 can show it again. */
function signedRequest(secret: string, event: WebhookEvent, at: Date) {
  const body = JSON.stringify(event);
  const timestamp = Math.floor(at.getTime() / 1000);
  const headers = {
    "content-type": "application/json",
    "user-agent": "cpq-platform-webhooks/1",
    "webhook-id": event.id,
    "webhook-timestamp": String(timestamp),
    "webhook-signature": signWebhook(secret, event.id, timestamp, body),
  };
  return { body, headers };
}

async function send(
  endpoint: { url: string; secret: string },
  event: WebhookEvent,
  o: Required<Pick<DeliverOptions, "fetch" | "lookup" | "now">>,
): Promise<Attempt> {
  const started = performance.now();
  const ms = () => Math.max(0, Math.round(performance.now() - started));
  try {
    const host = new URL(endpoint.url).hostname.replace(/^\[|\]$/g, "");
    const addresses = isIP(host) ? [host] : await o.lookup(host);
    if (addresses.length === 0 || addresses.some(isPrivateAddress))
      return { ok: false, status: null, body: null, error: "host resolves to a private address", ms: ms() };
    const { body, headers } = signedRequest(endpoint.secret, event, o.now);
    const res = await o.fetch(
      endpoint.url,
      {
        method: "POST",
        body,
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers,
      },
      addresses,
    );
    const ok = res.status >= 200 && res.status < 300;
    // Postgres keeps no NUL in text.
    const answer = res.body?.replaceAll("\0", "").slice(0, ANSWER_BYTES) || null;
    return { ok, status: res.status, body: answer, error: ok ? null : `HTTP ${res.status}`, ms: ms() };
  } catch (e) {
    const error = e instanceof Error ? e.message.slice(0, 300) : "error";
    return { ok: false, status: null, body: null, error, ms: ms() };
  }
}

/** Sends one organization's due deliveries. Returns how many were delivered and how many failed for good. */
export async function deliverOrganization(db: Db, organizationId: string, opts: DeliverOptions = {}) {
  const o = {
    now: opts.now ?? new Date(),
    fetch: opts.fetch ?? pinnedFetch,
    lookup: opts.lookup ?? defaultLookup,
  };
  // Claim: hold the due rows for a lease, so a second dispatcher running now skips them.
  const claimed = await withTenant(db, { organizationId }, async (tx) => {
    const due = await tx
      .select({ delivery: webhookDeliveries, url: webhookEndpoints.url, secret: webhookEndpoints.secret })
      .from(webhookDeliveries)
      .innerJoin(webhookEndpoints, eq(webhookEndpoints.id, webhookDeliveries.endpointId))
      .where(
        and(
          eq(webhookDeliveries.status, "pending"),
          lte(webhookDeliveries.nextAttemptAt, o.now),
          opts.delivery ? eq(webhookDeliveries.id, opts.delivery) : undefined,
        ),
      )
      .orderBy(asc(webhookDeliveries.createdAt))
      .limit(opts.limit ?? 25)
      .for("update", { of: webhookDeliveries, skipLocked: true });
    if (due.length)
      await tx
        .update(webhookDeliveries)
        .set({ nextAttemptAt: new Date(o.now.getTime() + LEASE_SECONDS * 1000) })
        .where(
          inArray(
            webhookDeliveries.id,
            due.map((d) => d.delivery.id),
          ),
        );
    return due;
  });
  let delivered = 0;
  let failed = 0;
  for (const d of claimed) {
    const r = await send({ url: d.url, secret: d.secret }, d.delivery.payload as WebhookEvent, o);
    const attempts = d.delivery.attempts + 1;
    const pause = WEBHOOK_RETRY_SECONDS[attempts - 1];
    const status = r.ok ? "delivered" : pause === undefined ? "failed" : "pending";
    if (status === "delivered") delivered++;
    if (status === "failed") failed++;
    await withTenant(db, { organizationId }, async (tx) => {
      await tx
        .update(webhookDeliveries)
        .set({
          status,
          attempts,
          lastResponseStatus: r.status,
          lastError: r.error,
          lastDurationMs: r.ms,
          deliveredAt: r.ok ? o.now : null,
          nextAttemptAt: pause === undefined || r.ok ? o.now : new Date(o.now.getTime() + pause * 1000),
        })
        .where(eq(webhookDeliveries.id, d.delivery.id));
      await tx.insert(webhookDeliveryAttempts).values({
        organizationId,
        deliveryId: d.delivery.id,
        attempt: attempts,
        at: o.now,
        responseStatus: r.status,
        responseBody: r.body,
        error: r.error,
        durationMs: r.ms,
      });
      // Every retry used up: whoever manages the webhooks is told, once a day an endpoint (board C21).
      if (status === "failed") {
        const today = new Date(`${o.now.toISOString().slice(0, 10)}T00:00:00Z`);
        const [other] = await tx
          .select({ id: webhookDeliveries.id })
          .from(webhookDeliveries)
          .where(
            and(
              eq(webhookDeliveries.endpointId, d.delivery.endpointId),
              eq(webhookDeliveries.status, "failed"),
              gte(webhookDeliveries.nextAttemptAt, today),
              ne(webhookDeliveries.id, d.delivery.id),
            ),
          )
          .limit(1);
        if (!other)
          tellByEmail(organizationId, {
            kind: "webhook_failing",
            endpointId: d.delivery.endpointId,
            deliveryId: d.delivery.id,
          });
        await notify(tx, organizationId, {
          kind: "webhook_failing",
          details: { endpointId: d.delivery.endpointId, host: new URL(d.url).host },
          once: `${d.delivery.endpointId}:${o.now.toISOString().slice(0, 10)}`,
          to: mayAll("webhook:manage"),
        });
      }
    });
  }
  return { delivered, failed, attempted: claimed.length };
}

/** The dispatcher (cron, or after a change): every organization with deliveries due. */
export async function deliverDue(db: Db, opts: DeliverOptions & { organizations?: number } = {}) {
  const now = opts.now ?? new Date();
  // node-postgres and PGlite both answer with { rows }.
  const res = (await db.execute(
    sql`select organization_id from webhook_due_organizations(${now.toISOString()}::timestamptz, ${opts.organizations ?? 50})`,
  )) as unknown as { rows: { organization_id: string }[] };
  const orgs = res.rows.map((r) => r.organization_id);
  const total = { organizations: orgs.length, delivered: 0, failed: 0, attempted: 0 };
  for (const org of orgs) {
    const r = await deliverOrganization(db, org, { ...opts, now });
    total.delivered += r.delivered;
    total.failed += r.failed;
    total.attempted += r.attempted;
  }
  return total;
}

// ---------------------------------------------------------------------------------------------------------------
// Settings > Webhooks (C6)

export interface WebhookEndpointView {
  id: string;
  url: string;
  description: string | null;
  events: WebhookEventType[];
  enabled: boolean;
  createdAt: Date;
}

/** An endpoint in C6's list: its deliveries that have not gone through since the last one that did. */
export interface WebhookEndpointRow extends WebhookEndpointView {
  failing: { count: number; since: Date } | null;
}

export interface WebhookDeliveryView {
  id: string;
  eventId: string;
  eventType: string;
  endpointId: string;
  host: string;
  status: "pending" | "delivered" | "failed";
  attempts: number;
  responseStatus: number | null;
  error: string | null;
  durationMs: number | null;
  createdAt: Date;
  nextAttemptAt: Date | null;
}

/** Board C28: one delivery, what was sent, what came back, and every attempt. */
export interface WebhookDeliveryDetail extends WebhookDeliveryView {
  url: string;
  /** The last request as it went out, or as it will: its body and its signed headers. */
  request: { body: string; headers: Record<string, string> };
  responseBody: string | null;
  /** Oldest first. Before they were kept one by one (0040), only the last is known. */
  attemptLog: { at: Date; status: number | null; error: string | null }[];
}

const viewOf = (d: typeof webhookDeliveries.$inferSelect, url: string): WebhookDeliveryView => ({
  id: d.id,
  eventId: d.eventId,
  eventType: d.eventType,
  endpointId: d.endpointId,
  host: hostOf(url),
  status: d.status,
  attempts: d.attempts,
  responseStatus: d.lastResponseStatus,
  error: d.lastError,
  durationMs: d.lastDurationMs,
  createdAt: d.createdAt,
  nextAttemptAt: d.status === "pending" ? d.nextAttemptAt : null,
});

const endpointColumns = {
  id: webhookEndpoints.id,
  url: webhookEndpoints.url,
  description: webhookEndpoints.description,
  events: webhookEndpoints.events,
  enabled: webhookEndpoints.enabled,
  createdAt: webhookEndpoints.createdAt,
};

function parseEvents(events: unknown): WebhookEventType[] {
  const list = Array.isArray(events) ? [...new Set(events)] : [];
  if (list.length === 0 || !list.every((e) => (WEBHOOK_EVENTS as readonly unknown[]).includes(e)))
    throw new ServiceError("invalid", "choose at least one known event", { field: "events" });
  return WEBHOOK_EVENTS.filter((e) => list.includes(e));
}

const hostOf = (url: string) => new URL(url).host;

export const webhookService = {
  /** C6: the endpoints, without their secrets, and the latest deliveries. */
  async list(db: Db, ctx: ServiceContext, p: { deliveries?: number } = {}) {
    assertCan(ctx, "webhook:manage");
    return tenant(db, ctx, async (tx) => {
      const endpoints: WebhookEndpointView[] = await tx
        .select(endpointColumns)
        .from(webhookEndpoints)
        .orderBy(asc(webhookEndpoints.createdAt));
      const rows = await tx
        .select({ d: webhookDeliveries, url: webhookEndpoints.url })
        .from(webhookDeliveries)
        .innerJoin(webhookEndpoints, eq(webhookEndpoints.id, webhookDeliveries.endpointId))
        .orderBy(desc(webhookDeliveries.createdAt))
        .limit(Math.min(p.deliveries ?? 50, 200));
      const deliveries: WebhookDeliveryView[] = rows.map(({ d, url }) => viewOf(d, url));
      // Not gone through: failed for good, or waiting for a retry after an error.
      const bad = await tx
        .select({
          endpointId: webhookDeliveries.endpointId,
          count: sql<number>`count(*)::int`,
          since: sql<string>`min(${webhookDeliveries.createdAt})`,
        })
        .from(webhookDeliveries)
        .where(
          or(
            eq(webhookDeliveries.status, "failed"),
            and(eq(webhookDeliveries.status, "pending"), gt(webhookDeliveries.attempts, 0)),
          ),
        )
        .groupBy(webhookDeliveries.endpointId);
      const rowsOut: WebhookEndpointRow[] = endpoints.map((e) => {
        const b = bad.find((x) => x.endpointId === e.id);
        return { ...e, failing: b ? { count: b.count, since: new Date(b.since) } : null };
      });
      return { endpoints: rowsOut, deliveries };
    });
  },

  /** Board C28. */
  async delivery(db: Db, ctx: ServiceContext, id: string): Promise<WebhookDeliveryDetail> {
    assertCan(ctx, "webhook:manage");
    return tenant(db, ctx, async (tx) => {
      const [row] = await tx
        .select({ d: webhookDeliveries, url: webhookEndpoints.url, secret: webhookEndpoints.secret })
        .from(webhookDeliveries)
        .innerJoin(webhookEndpoints, eq(webhookEndpoints.id, webhookDeliveries.endpointId))
        .where(eq(webhookDeliveries.id, id));
      if (!row) throw new ServiceError("not_found", "delivery not found");
      const { d, url, secret } = row;
      const log = await tx
        .select()
        .from(webhookDeliveryAttempts)
        .where(eq(webhookDeliveryAttempts.deliveryId, id))
        .orderBy(asc(webhookDeliveryAttempts.at));
      const last = log.at(-1);
      const at = last?.at ?? d.deliveredAt ?? d.createdAt;
      return {
        ...viewOf(d, url),
        url,
        request: signedRequest(secret, d.payload as WebhookEvent, at),
        responseBody: last?.responseBody ?? null,
        attemptLog: log.length
          ? log.map((a) => ({ at: a.at, status: a.responseStatus, error: a.error }))
          : d.attempts
            ? [{ at, status: d.lastResponseStatus, error: d.lastError }]
            : [],
      };
    });
  },

  /** Board C28 "Riprova ora": this delivery alone, due now, with its retries ahead of it again. */
  async retryDelivery(db: Db, ctx: ServiceContext, id: string) {
    assertCan(ctx, "webhook:manage");
    return tenant(db, ctx, async (tx) => {
      const [row] = await tx
        .update(webhookDeliveries)
        .set({ status: "pending", attempts: 0, nextAttemptAt: new Date() })
        .where(and(eq(webhookDeliveries.id, id), ne(webhookDeliveries.status, "delivered")))
        .returning({ id: webhookDeliveries.id });
      if (!row) throw new ServiceError("conflict", "delivery already delivered");
    });
  },

  /** A new endpoint. The secret is returned here, and afterwards only by `secret`. */
  async create(db: Db, ctx: ServiceContext, input: { url: string; events: unknown; description?: string | null }) {
    assertCan(ctx, "webhook:manage");
    const url = normalizeWebhookUrl(input.url);
    const events = parseEvents(input.events);
    const description = input.description?.trim().slice(0, 200) || null;
    return tenant(db, ctx, async (tx) => {
      const [{ n } = { n: 0 }] = await tx.select({ n: sql<number>`count(*)::int` }).from(webhookEndpoints);
      if (n >= MAX_ENDPOINTS) throw new ServiceError("conflict", `at most ${MAX_ENDPOINTS} endpoints`);
      const secret = newWebhookSecret();
      const [row] = await tx
        .insert(webhookEndpoints)
        .values({ organizationId: ctx.organizationId, url, events, description, secret, createdBy: ctx.userId })
        .returning(endpointColumns);
      if (!row) throw new ServiceError("conflict", "endpoint not saved");
      await recordAudit(tx, ctx, {
        action: "webhook.created",
        subject: { type: "webhook", id: row.id, label: hostOf(url) },
        details: { events },
      });
      return { endpoint: row as WebhookEndpointView, secret };
    });
  },

  async update(
    db: Db,
    ctx: ServiceContext,
    id: string,
    input: { url?: string; events?: unknown; description?: string | null; enabled?: boolean },
  ) {
    assertCan(ctx, "webhook:manage");
    const set: Partial<typeof webhookEndpoints.$inferInsert> = { updatedAt: new Date() };
    if (input.url !== undefined) set.url = normalizeWebhookUrl(input.url);
    if (input.events !== undefined) set.events = parseEvents(input.events);
    if (input.description !== undefined) set.description = input.description?.trim().slice(0, 200) || null;
    if (input.enabled !== undefined) set.enabled = input.enabled;
    return tenant(db, ctx, async (tx) => {
      const [row] = await tx
        .update(webhookEndpoints)
        .set(set)
        .where(eq(webhookEndpoints.id, id))
        .returning(endpointColumns);
      if (!row) throw new ServiceError("not_found", "endpoint not found");
      await recordAudit(tx, ctx, {
        action: "webhook.updated",
        subject: { type: "webhook", id, label: hostOf(row.url) },
        details: { events: row.events, enabled: row.enabled },
      });
      return row as WebhookEndpointView;
    });
  },

  /** Removes the endpoint and its delivery log. */
  async remove(db: Db, ctx: ServiceContext, id: string) {
    assertCan(ctx, "webhook:manage");
    return tenant(db, ctx, async (tx) => {
      const [row] = await tx
        .delete(webhookEndpoints)
        .where(eq(webhookEndpoints.id, id))
        .returning({ url: webhookEndpoints.url });
      if (!row) throw new ServiceError("not_found", "endpoint not found");
      await recordAudit(tx, ctx, {
        action: "webhook.deleted",
        subject: { type: "webhook", id, label: hostOf(row.url) },
      });
    });
  },

  /** The signing secret, for the owner to copy into the receiving system. */
  async secret(db: Db, ctx: ServiceContext, id: string) {
    assertCan(ctx, "webhook:manage");
    return tenant(db, ctx, async (tx) => {
      const [row] = await tx
        .select({ secret: webhookEndpoints.secret })
        .from(webhookEndpoints)
        .where(eq(webhookEndpoints.id, id));
      if (!row) throw new ServiceError("not_found", "endpoint not found");
      return row.secret;
    });
  },

  /** A new secret; the old one stops working at once. */
  async rotateSecret(db: Db, ctx: ServiceContext, id: string) {
    assertCan(ctx, "webhook:manage");
    return tenant(db, ctx, async (tx) => {
      const secret = newWebhookSecret();
      const [row] = await tx
        .update(webhookEndpoints)
        .set({ secret, updatedAt: new Date() })
        .where(eq(webhookEndpoints.id, id))
        .returning({ url: webhookEndpoints.url });
      if (!row) throw new ServiceError("not_found", "endpoint not found");
      await recordAudit(tx, ctx, {
        action: "webhook.updated",
        subject: { type: "webhook", id, label: hostOf(row.url) },
        details: { secretRotated: true },
      });
      return secret;
    });
  },

  /** C6 "Riprova ora": every delivery of the endpoint that has not gone through is due now, with a fresh set of attempts. */
  async retry(db: Db, ctx: ServiceContext, id: string) {
    assertCan(ctx, "webhook:manage");
    return tenant(db, ctx, async (tx) => {
      const rows = await tx
        .update(webhookDeliveries)
        .set({ status: "pending", attempts: 0, nextAttemptAt: new Date() })
        .where(
          and(
            eq(webhookDeliveries.endpointId, id),
            or(
              eq(webhookDeliveries.status, "failed"),
              and(eq(webhookDeliveries.status, "pending"), gt(webhookDeliveries.attempts, 0)),
            ),
          ),
        )
        .returning({ id: webhookDeliveries.id });
      return rows.length;
    });
  },

  /** C6 "Prova": a `webhook.test` event to this endpoint only, delivered on the next run. */
  async test(db: Db, ctx: ServiceContext, id: string) {
    assertCan(ctx, "webhook:manage");
    return tenant(db, ctx, async (tx) => {
      const [row] = await tx
        .select({ id: webhookEndpoints.id })
        .from(webhookEndpoints)
        .where(eq(webhookEndpoints.id, id));
      if (!row) throw new ServiceError("not_found", "endpoint not found");
      const eventId = `evt_${randomBytes(12).toString("hex")}`;
      const event: WebhookEvent = {
        id: eventId,
        type: "webhook.test",
        timestamp: new Date().toISOString(),
        data: { endpoint_id: id, message: "Test event from the configurator" },
      };
      await tx.insert(webhookDeliveries).values({
        organizationId: ctx.organizationId,
        endpointId: id,
        eventId,
        eventType: "webhook.test" as WebhookEventType,
        payload: event,
      });
      return eventId;
    });
  },
};
