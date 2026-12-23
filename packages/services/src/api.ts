/**
 * REST API v1 (roadmap F6.1): what an organization's own systems do with an API key. The routes in apps/web only
 * read the request and write the answer; every rule is here, on the same services the app uses, so a key can do
 * nothing a sales person could not (role `sales`, ADR 0005) and every change has its audit entry (channel `api`).
 *
 * Shapes are snake_case and match the webhook payloads (F6.4): a quote read here is the quote a `quote.created`
 * event carried. The engine decides; the API only passes its inputs and its answer (ADR 0012).
 */

import { createHash } from "node:crypto";
import { type Db, schema, type Tx, withTenant } from "@cpq-platform/db";
import {
  DraftDocumentSchema,
  type Evaluation,
  type PriceResult,
  type Selections,
  SelectionsSchema,
} from "@cpq-platform/engine";
import { and, asc, desc, eq, gt, inArray, lt, or, sql } from "drizzle-orm";
import type { ApiKeyPrincipal, ApiScope } from "./api-keys.ts";
import { configurationCode, configurationService, runEngine } from "./configurations.ts";
import { productInUse } from "./configurators.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { orgPricing } from "./price-lists.ts";
import { type QuoteEventKind, type QuoteStatus, quoteCode, quoteService, quoteStatus } from "./quotes.ts";
import { quoteEventData, siteRequestEventData } from "./webhooks.ts";

const {
  apiIdempotencyKeys,
  apiRateWindows,
  configurations,
  externalRefs,
  modelVersions,
  products,
  quoteEvents,
  siteRequests,
} = schema;

/** The context a key acts with: its organization, as a sales person, on the `api` channel (or `mcp`, ADR 0019). */
export function apiContext(p: ApiKeyPrincipal): ServiceContext {
  return { organizationId: p.organizationId, userId: p.userId ?? p.keyId, role: "sales", channel: p.channel ?? "api" };
}

/** Refuses a key without `scope`, saying which scope is missing (the key itself is known by now). */
export function requireScope(p: ApiKeyPrincipal, scope: ApiScope) {
  if (!p.scopes.includes(scope))
    throw new ServiceError("forbidden", `this key lacks the ${scope} permission`, { reason: "scope", scope });
}

const tenant = <T>(db: Db, ctx: ServiceContext, fn: (tx: Tx) => Promise<T>) =>
  withTenant(db, { organizationId: ctx.organizationId }, fn);

// ---------------------------------------------------------------------------------------------------------------
// Input

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
export const today = (now = new Date()) => now.toISOString().slice(0, 10);

type Body = Record<string, unknown>;

/** A JSON object body, or `invalid`. */
export function bodyObject(input: unknown): Body {
  if (input === null || typeof input !== "object" || Array.isArray(input))
    throw new ServiceError("invalid", "the body must be a JSON object");
  return input as Body;
}

function text(b: Body, field: string, opts: { max?: number; optional?: boolean } = {}): string | undefined {
  const v = b[field];
  if (v === undefined || v === null) {
    if (opts.optional) return undefined;
    throw new ServiceError("invalid", `${field} is required`, { field });
  }
  if (typeof v !== "string" || !v.trim()) throw new ServiceError("invalid", `${field} must be text`, { field });
  if (v.length > (opts.max ?? 200)) throw new ServiceError("invalid", `${field} is too long`, { field });
  return v.trim();
}

function dateOf(b: Body, now: Date): string {
  const d = text(b, "date", { optional: true, max: 10 }) ?? today(now);
  if (!ISO_DATE.test(d) || Number.isNaN(Date.parse(d)))
    throw new ServiceError("invalid", "date must be YYYY-MM-DD", { field: "date" });
  return d;
}

function selectionsOf(b: Body): Selections {
  const s = SelectionsSchema.safeParse(b.selections ?? {});
  if (!s.success) throw new ServiceError("invalid", "selections are not valid", { field: "selections" });
  return s.data;
}

// ---------------------------------------------------------------------------------------------------------------
// Pages: `limit` items after `cursor`, newest or first by a stable key

export interface Page<T> {
  data: T[];
  has_more: boolean;
  next_cursor: string | null;
}

export const PAGE_DEFAULT = 25;
export const PAGE_MAX = 100;

export function pageLimit(raw: string | null | undefined): number {
  if (raw === null || raw === undefined || raw === "") return PAGE_DEFAULT;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > PAGE_MAX)
    throw new ServiceError("invalid", `limit must be a whole number from 1 to ${PAGE_MAX}`, { field: "limit" });
  return n;
}

const encodeCursor = (v: string | number) => Buffer.from(JSON.stringify(v)).toString("base64url");
function decodeCursor<T extends string | number>(raw: string | null | undefined, kind: "string" | "number"): T | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    if (typeof v === kind) return v as T;
  } catch {
    // falls through
  }
  throw new ServiceError("invalid", "cursor is not valid", { field: "cursor" });
}

function page<T, K extends string | number>(rows: T[], limit: number, key: (r: T) => K): Page<T> {
  const data = rows.slice(0, limit);
  const last = data.at(-1);
  const has_more = rows.length > limit;
  return { data, has_more, next_cursor: has_more && last !== undefined ? encodeCursor(key(last)) : null };
}

// ---------------------------------------------------------------------------------------------------------------
// Shapes

const versionOut = (v: { id: string; number: number; documentSha256: string; publishedAt: Date }) => ({
  id: v.id,
  number: v.number,
  document_sha256: v.documentSha256,
  published_at: v.publishedAt.toISOString(),
});

function evaluationOut(e: Evaluation) {
  const explanation = (x: Evaluation["violations"][number]) => ({
    kind: x.kind,
    id: x.id,
    message: x.message,
    ...(x.messages ? { messages: x.messages } : {}),
    values: x.values,
  });
  return {
    status: e.status,
    values: e.values,
    formulas: e.formulas,
    missing: e.missing,
    violations: e.violations.map(explanation),
    warnings: e.warnings.map(explanation),
    selection_errors: e.selectionErrors,
    ignored_selections: e.ignoredSelections,
  };
}

function priceOut(p: PriceResult) {
  if (!p.ok) return { ok: false as const, reason: p.reason };
  return {
    ok: true as const,
    currency: p.currency,
    price_list: { id: p.priceListId, version: p.priceListVersion },
    lines: p.lines,
    unit_net: p.unitNet,
    quantity: p.quantity,
    line_total: p.lineTotal,
    tier_discount: p.tierDiscount,
    net: p.net,
    vat: p.vat,
    gross: p.gross,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Products

/** The product with `key` that is in use and published, and its version `number` (default: the latest). */
async function publishedVersion(tx: Tx, key: string, number?: number) {
  const [p] = await tx
    .select()
    .from(products)
    .where(and(eq(products.key, key), productInUse));
  if (!p) throw new ServiceError("not_found", "product not found", { field: "product" });
  const [v] = await tx
    .select()
    .from(modelVersions)
    .where(
      number === undefined
        ? eq(modelVersions.productId, p.id)
        : and(eq(modelVersions.productId, p.id), eq(modelVersions.number, number)),
    )
    .orderBy(desc(modelVersions.number))
    .limit(1);
  if (!v) throw new ServiceError("not_found", number === undefined ? "product not published" : "version not found");
  return { product: p, version: v, document: DraftDocumentSchema.parse(v.document) };
}

function versionNumberOf(b: Body): number | undefined {
  const v = b.version;
  if (v === undefined || v === null) return undefined;
  if (!Number.isInteger(v) || (v as number) < 1)
    throw new ServiceError("invalid", "version must be a version number", { field: "version" });
  return v as number;
}

// ---------------------------------------------------------------------------------------------------------------
// External references (F6.1.6): what another system calls a quote or a request, and when it marked it imported

type ExternalSubject = "quote" | "site_request";

async function externalOf(tx: Tx, type: ExternalSubject, ids: string[]) {
  const rows = ids.length
    ? await tx
        .select()
        .from(externalRefs)
        .where(and(eq(externalRefs.subjectType, type), inArray(externalRefs.subjectId, ids)))
    : [];
  const out = new Map<string, { ref: string; synced_at: string }>();
  for (const r of rows) out.set(r.subjectId, { ref: r.externalRef, synced_at: r.syncedAt.toISOString() });
  return out;
}

function importedFilter(raw: string | null | undefined): boolean | null {
  if (raw === null || raw === undefined || raw === "") return null;
  if (raw === "true" || raw === "false") return raw === "true";
  throw new ServiceError("invalid", "imported must be true or false", { field: "imported" });
}

async function setExternal(db: Db, who: ApiKeyPrincipal, type: ExternalSubject, id: string, input: unknown) {
  requireScope(who, "integrations:write");
  const ctx = apiContext(who);
  const b = bodyObject(input);
  const ref = text(b, "external_ref") as string;
  await tenant(db, ctx, async (tx) => {
    const table = type === "quote" ? schema.quotes : siteRequests;
    const [found] = await tx.select({ id: table.id }).from(table).where(eq(table.id, id));
    if (!found) throw new ServiceError("not_found", `${type === "quote" ? "quote" : "request"} not found`);
    await tx
      .insert(externalRefs)
      .values({
        organizationId: ctx.organizationId,
        subjectType: type,
        subjectId: id,
        externalRef: ref,
        apiKeyId: who.keyId,
      })
      .onConflictDoUpdate({
        target: [externalRefs.organizationId, externalRefs.subjectType, externalRefs.subjectId],
        set: { externalRef: ref, apiKeyId: who.keyId, syncedAt: new Date() },
      });
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Idempotency and the rate limit, kept in the database so every server agrees

export const IDEMPOTENCY_HOURS = 24;
export const API_RATE_LIMIT = { requests: 120, windowSeconds: 60 } as const;

export interface ApiAnswer {
  status: number;
  body: unknown;
  /** True when the answer is the stored one of an earlier request with the same Idempotency-Key. */
  replayed?: boolean;
}

/** The answer a key's write gets: the shape the route sends back. */
export type ApiWrite = () => Promise<ApiAnswer>;

export const apiService = {
  /** GET /v1/products: the published products in use, by key. */
  async listProducts(db: Db, who: ApiKeyPrincipal, q: { limit?: string | null; cursor?: string | null }) {
    requireScope(who, "configure");
    const ctx = apiContext(who);
    assertCan(ctx, "model:read");
    const limit = pageLimit(q.limit);
    const after = decodeCursor<string>(q.cursor, "string");
    return tenant(db, ctx, async (tx) => {
      const rows = await tx
        .select({ id: products.id, key: products.key, name: products.name })
        .from(products)
        .where(after === null ? productInUse : and(productInUse, gt(products.key, after)))
        .orderBy(asc(products.key));
      const out = [];
      for (const p of rows) {
        if (out.length > limit) break;
        const [v] = await tx
          .select()
          .from(modelVersions)
          .where(eq(modelVersions.productId, p.id))
          .orderBy(desc(modelVersions.number))
          .limit(1);
        if (v) out.push({ id: p.id, key: p.key, name: p.name, version: versionOut(v) });
      }
      return page(out, limit, (p) => p.key);
    });
  },

  /** GET /v1/products/{key}: the product's latest published version (or `version`), with its model. */
  async getProduct(db: Db, who: ApiKeyPrincipal, key: string, version?: string | null) {
    requireScope(who, "configure");
    const ctx = apiContext(who);
    assertCan(ctx, "model:read");
    let number: number | undefined;
    if (version !== undefined && version !== null && version !== "") {
      number = Number(version);
      if (!Number.isInteger(number) || number < 1)
        throw new ServiceError("invalid", "version must be a version number", { field: "version" });
    }
    return tenant(db, ctx, async (tx) => {
      const { product, version: v, document } = await publishedVersion(tx, key, number);
      return {
        id: product.id,
        key: product.key,
        name: product.name,
        version: versionOut(v),
        model: document.model,
      };
    });
  },

  /**
   * POST /v1/configurations/validate: what the engine says about `selections` on the product's version: status,
   * decided values, what is missing, what is violated, and the price at `date` (for `customer_id`, if given).
   * Nothing is saved.
   */
  async validate(db: Db, who: ApiKeyPrincipal, input: unknown, now = new Date()) {
    requireScope(who, "configure");
    const ctx = apiContext(who);
    assertCan(ctx, "model:read");
    const b = bodyObject(input);
    const key = text(b, "product") as string;
    const number = versionNumberOf(b);
    const selections = selectionsOf(b);
    const date = dateOf(b, now);
    const customerId = text(b, "customer_id", { optional: true }) ?? null;
    return tenant(db, ctx, async (tx) => {
      const { product, version, document } = await publishedVersion(tx, key, number);
      const result = runEngine(document, selections, date, customerId, await orgPricing(tx, customerId));
      return {
        product: { id: product.id, key: product.key, name: product.name },
        version: versionOut(version),
        date,
        ...evaluationOut(result.evaluation),
        price: priceOut(result.price),
      };
    });
  },

  /** POST /v1/prices: the price alone, for a configuration the engine calls complete. */
  async price(db: Db, who: ApiKeyPrincipal, input: unknown, now = new Date()) {
    const r = await apiService.validate(db, who, input, now);
    return { product: r.product, version: r.version, date: r.date, status: r.status, price: r.price };
  },

  /**
   * POST /v1/configurations: saves a configuration on the product's version, as the app's Save does. The engine
   * runs again on save; an incomplete or invalid configuration is saved with its status, like in the app.
   */
  async saveConfiguration(db: Db, who: ApiKeyPrincipal, input: unknown, now = new Date()) {
    requireScope(who, "configure");
    const ctx = apiContext(who);
    const b = bodyObject(input);
    const key = text(b, "product") as string;
    const name = text(b, "name") as string;
    const number = versionNumberOf(b);
    const selections = selectionsOf(b);
    const versionId = await tenant(db, ctx, async (tx) => (await publishedVersion(tx, key, number)).version.id);
    const row = await configurationService.save(db, ctx, {
      versionId,
      input: { name, selections },
      date: today(now),
    });
    return apiService.getConfiguration(db, who, row.id);
  },

  /** GET /v1/configurations/{id}. */
  async getConfiguration(db: Db, who: ApiKeyPrincipal, id: string) {
    requireScope(who, "configure");
    const ctx = apiContext(who);
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => {
      const [r] = await tx
        .select({
          c: configurations,
          product: { id: products.id, key: products.key, name: products.name },
          version: modelVersions,
        })
        .from(configurations)
        .innerJoin(products, eq(products.id, configurations.productId))
        .innerJoin(modelVersions, eq(modelVersions.id, configurations.modelVersionId))
        .where(eq(configurations.id, id));
      if (!r) throw new ServiceError("not_found", "configuration not found");
      const c = r.c;
      return {
        id: c.id,
        code: configurationCode(c.number, c.createdAt),
        name: c.name,
        source: c.source,
        status: c.status,
        product: r.product,
        version: versionOut(r.version),
        selections: c.selections,
        price: c.gross === null ? null : { gross: c.gross, currency: c.currency },
        customer_id: c.customerId,
        created_at: c.createdAt.toISOString(),
        updated_at: c.updatedAt.toISOString(),
      };
    });
  },

  /** GET /v1/quotes: newest first, `status` to filter. */
  async listQuotes(
    db: Db,
    who: ApiKeyPrincipal,
    q: { limit?: string | null; cursor?: string | null; status?: string | null; imported?: string | null },
    now = new Date(),
  ) {
    requireScope(who, "quotes:read");
    const ctx = apiContext(who);
    const limit = pageLimit(q.limit);
    const before = decodeCursor<number>(q.cursor, "number");
    const statuses: QuoteStatus[] = ["draft", "sent", "accepted", "declined", "expired"];
    if (q.status && !statuses.includes(q.status as QuoteStatus))
      throw new ServiceError("invalid", `status must be one of ${statuses.join(", ")}`, { field: "status" });
    const imported = importedFilter(q.imported);
    const all = await quoteService.list(db, ctx, now);
    const external = await tenant(db, ctx, (tx) =>
      externalOf(
        tx,
        "quote",
        all.map((r) => r.id),
      ),
    );
    const rows = all.filter(
      (r) =>
        (before === null || r.number < before) &&
        (!q.status || r.status === q.status) &&
        (imported === null || external.has(r.id) === imported),
    );
    const out = rows.slice(0, limit + 1).map((r) => ({
      id: r.id,
      code: r.code,
      title: r.title,
      status: r.status,
      product: { key: r.productKey, name: r.productName },
      configuration: { code: r.configurationCode },
      customer_id: r.customerId,
      total: { gross: r.gross, currency: r.currency },
      positions: r.positions,
      price_date: r.priceDate,
      created_at: r.createdAt.toISOString(),
      updated_at: r.updatedAt.toISOString(),
      sent_at: r.sentAt?.toISOString() ?? null,
      expires_at: r.expiresAt?.toISOString() ?? null,
      external: external.get(r.id) ?? null,
      _number: r.number,
    }));
    const p = page(out, limit, (r) => r._number);
    return { ...p, data: p.data.map(({ _number, ...r }) => r) };
  },

  /** GET /v1/quotes/{id}: the quote's frozen snapshot (as in the webhooks) and its status. */
  async getQuote(db: Db, who: ApiKeyPrincipal, id: string, now = new Date()) {
    requireScope(who, "quotes:read");
    const ctx = apiContext(who);
    assertCan(ctx, "quote:read");
    return tenant(db, ctx, async (tx) => {
      const data = await quoteEventData(tx, id, quoteCode);
      const events = await tx
        .select({ kind: quoteEvents.kind, at: quoteEvents.at })
        .from(quoteEvents)
        .where(eq(quoteEvents.quoteId, id))
        .orderBy(asc(quoteEvents.at));
      const s = quoteStatus(events, now);
      const external = await externalOf(tx, "quote", [id]);
      return {
        ...data,
        external: external.get(id) ?? null,
        status: s.status,
        sent_at: s.sentAt?.toISOString() ?? null,
        expires_at: s.expiresAt?.toISOString() ?? null,
        events: events.map((e) => ({ kind: e.kind, at: e.at.toISOString() })),
      };
    });
  },

  /**
   * POST /v1/quotes: issues a quote from a saved configuration, priced at today's date like the app's. The issuer
   * is the organization, as in the app (the PDF's heading); the key shows as who made it. Only a complete, valid
   * configuration with a price.
   */
  async createQuote(db: Db, who: ApiKeyPrincipal, input: unknown, now = new Date()) {
    requireScope(who, "quotes:write");
    const ctx = apiContext(who);
    const b = bodyObject(input);
    const configurationId = text(b, "configuration_id") as string;
    const [org] = await db
      .select({ name: schema.organization.name })
      .from(schema.organization)
      .where(eq(schema.organization.id, who.organizationId));
    const created = await quoteService.create(db, ctx, {
      configurationId,
      date: today(now),
      issuer: { name: org?.name ?? who.name },
    });
    return apiService.getQuote(db, { ...who, scopes: [...who.scopes, "quotes:read"] }, created.id, now);
  },

  /**
   * POST /v1/quotes/{id}/events: what the customer answered, as G4's buttons record it: `sent`, then `accepted`
   * or `declined`. An accepted quote sends `quote.accepted` to the webhooks.
   */
  async recordQuoteEvent(db: Db, who: ApiKeyPrincipal, id: string, input: unknown, now = new Date()) {
    requireScope(who, "quotes:write");
    const ctx = apiContext(who);
    const b = bodyObject(input);
    const kind = text(b, "kind", { max: 20 }) as string;
    const kinds: QuoteEventKind[] = ["sent", "accepted", "declined"];
    if (!kinds.includes(kind as QuoteEventKind))
      throw new ServiceError("invalid", `kind must be one of ${kinds.join(", ")}`, { field: "kind" });
    await quoteService.record(db, ctx, id, kind as QuoteEventKind);
    return apiService.getQuote(db, { ...who, scopes: [...who.scopes, "quotes:read"] }, id, now);
  },

  /**
   * Runs a write once per `Idempotency-Key`. The first request runs and its answer is kept a day; a repeat with the
   * same key and the same method, path and body gets that answer again (`replayed`). The same key on another request,
   * or while the first is still running, is a conflict. A write that fails is not kept, so it can be tried again.
   */
  async idempotent(
    db: Db,
    who: ApiKeyPrincipal,
    p: { key: string | null; method: string; path: string; body: string },
    run: ApiWrite,
    now = new Date(),
  ): Promise<ApiAnswer> {
    if (p.key === null) return run();
    if (p.key.length < 1 || p.key.length > 255)
      throw new ServiceError("invalid", "Idempotency-Key must be 1 to 255 characters", { field: "Idempotency-Key" });
    const ctx = apiContext(who);
    const requestHash = createHash("sha256").update(`${p.method} ${p.path}\n${p.body}`).digest("hex");
    const where = and(eq(apiIdempotencyKeys.apiKeyId, who.keyId), eq(apiIdempotencyKeys.idempotencyKey, p.key));
    const earlier = await tenant(db, ctx, async (tx) => {
      // A key older than a day is free again.
      await tx
        .delete(apiIdempotencyKeys)
        .where(
          and(
            eq(apiIdempotencyKeys.apiKeyId, who.keyId),
            lt(apiIdempotencyKeys.createdAt, new Date(now.getTime() - IDEMPOTENCY_HOURS * 3_600_000)),
          ),
        );
      const inserted = await tx
        .insert(apiIdempotencyKeys)
        .values({
          organizationId: ctx.organizationId,
          apiKeyId: who.keyId,
          idempotencyKey: p.key as string,
          requestHash,
          createdAt: now,
        })
        .onConflictDoNothing()
        .returning({ key: apiIdempotencyKeys.idempotencyKey });
      if (inserted.length) return null;
      const [row] = await tx.select().from(apiIdempotencyKeys).where(where);
      return row ?? null;
    });
    if (earlier) {
      if (earlier.requestHash !== requestHash)
        throw new ServiceError("conflict", "this Idempotency-Key was used for another request", {
          reason: "idempotency_mismatch",
        });
      if (earlier.responseStatus === null)
        throw new ServiceError("conflict", "a request with this Idempotency-Key is still running", {
          reason: "idempotency_in_progress",
        });
      return { status: earlier.responseStatus, body: earlier.responseBody, replayed: true };
    }
    try {
      const answer = await run();
      await tenant(db, ctx, (tx) =>
        tx
          .update(apiIdempotencyKeys)
          .set({ responseStatus: answer.status, responseBody: answer.body as object })
          .where(where),
      );
      return answer;
    } catch (e) {
      await tenant(db, ctx, (tx) => tx.delete(apiIdempotencyKeys).where(where));
      throw e;
    }
  },

  /** Counts one request of the key in the current window; `ok` false past the limit. */
  async takeRequest(db: Db, who: ApiKeyPrincipal, now = new Date()) {
    const span = API_RATE_LIMIT.windowSeconds * 1000;
    const start = new Date(now.getTime() - (now.getTime() % span));
    const ctx = apiContext(who);
    const count = await tenant(db, ctx, async (tx) => {
      const [row] = await tx
        .insert(apiRateWindows)
        .values({ organizationId: ctx.organizationId, apiKeyId: who.keyId, windowStart: start, count: 1 })
        .onConflictDoUpdate({
          target: [apiRateWindows.organizationId, apiRateWindows.apiKeyId, apiRateWindows.windowStart],
          set: { count: sql`${apiRateWindows.count} + 1` },
        })
        .returning({ count: apiRateWindows.count });
      // The windows before this one are no longer needed.
      if (row?.count === 1)
        await tx
          .delete(apiRateWindows)
          .where(and(eq(apiRateWindows.apiKeyId, who.keyId), lt(apiRateWindows.windowStart, start)));
      return row?.count ?? 1;
    });
    const reset = Math.ceil((start.getTime() + span - now.getTime()) / 1000);
    return {
      ok: count <= API_RATE_LIMIT.requests,
      reset,
      headers: {
        "ratelimit-limit": String(API_RATE_LIMIT.requests),
        "ratelimit-remaining": String(Math.max(0, API_RATE_LIMIT.requests - count)),
        "ratelimit-reset": String(reset),
      },
    };
  },

  /** PUT /v1/quotes/{id}/external-reference: the ERP's own number for the quote, marking it imported. */
  async setQuoteExternal(db: Db, who: ApiKeyPrincipal, id: string, input: unknown, now = new Date()) {
    await setExternal(db, who, "quote", id, input);
    return apiService.getQuote(db, { ...who, scopes: [...who.scopes, "quotes:read"] }, id, now);
  },

  /** GET /v1/requests: the requests from the website's configurator, newest first; `imported` to filter. */
  async listRequests(
    db: Db,
    who: ApiKeyPrincipal,
    q: { limit?: string | null; cursor?: string | null; imported?: string | null },
  ) {
    requireScope(who, "requests:read");
    const ctx = apiContext(who);
    assertCan(ctx, "quote:create");
    const limit = pageLimit(q.limit);
    const before = decodeCursor<string>(q.cursor, "string");
    const imported = importedFilter(q.imported);
    return tenant(db, ctx, async (tx) => {
      let after: { at: Date; id: string } | null = null;
      if (before) {
        const [at, id] = before.split("|");
        if (!at || !id || Number.isNaN(Date.parse(at)))
          throw new ServiceError("invalid", "cursor is not valid", { field: "cursor" });
        after = { at: new Date(at), id };
      }
      const refs = sql`exists (select 1 from external_refs e where e.subject_type = 'site_request' and e.subject_id = ${siteRequests.id})`;
      const rows = await tx
        .select({ id: siteRequests.id, createdAt: siteRequests.createdAt, status: siteRequests.status })
        .from(siteRequests)
        .where(
          and(
            after
              ? or(
                  lt(siteRequests.createdAt, after.at),
                  and(eq(siteRequests.createdAt, after.at), lt(siteRequests.id, after.id)),
                )
              : undefined,
            imported === null ? undefined : imported ? refs : sql`not ${refs}`,
          ),
        )
        .orderBy(desc(siteRequests.createdAt), desc(siteRequests.id))
        .limit(limit + 1);
      const external = await externalOf(
        tx,
        "site_request",
        rows.map((r) => r.id),
      );
      const out = [];
      for (const r of rows)
        out.push({
          ...(await siteRequestEventData(tx, r.id)),
          status: r.status,
          external: external.get(r.id) ?? null,
          _cursor: `${r.createdAt.toISOString()}|${r.id}`,
        });
      const p = page(out, limit, (r) => r._cursor);
      return { ...p, data: p.data.map(({ _cursor, ...r }) => r) };
    });
  },

  /** GET /v1/requests/{id}: one request, as `request.created` carried it, with its status and external reference. */
  async getRequest(db: Db, who: ApiKeyPrincipal, id: string) {
    requireScope(who, "requests:read");
    const ctx = apiContext(who);
    assertCan(ctx, "quote:create");
    return tenant(db, ctx, async (tx) => {
      const [r] = await tx.select({ status: siteRequests.status }).from(siteRequests).where(eq(siteRequests.id, id));
      if (!r) throw new ServiceError("not_found", "request not found");
      const external = await externalOf(tx, "site_request", [id]);
      return { ...(await siteRequestEventData(tx, id)), status: r.status, external: external.get(id) ?? null };
    });
  },

  /** PUT /v1/requests/{id}/external-reference: the ERP's own number for the request, marking it imported. */
  async setRequestExternal(db: Db, who: ApiKeyPrincipal, id: string, input: unknown) {
    await setExternal(db, who, "site_request", id, input);
    return apiService.getRequest(db, { ...who, scopes: [...who.scopes, "requests:read"] }, id);
  },
};
