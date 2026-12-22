/**
 * REST API v1 (roadmap F6.1): what an organization's own systems do with an API key. The routes in apps/web only
 * read the request and write the answer; every rule is here, on the same services the app uses, so a key can do
 * nothing a sales person could not (role `sales`, ADR 0005) and every change has its audit entry (channel `api`).
 *
 * Shapes are snake_case and match the webhook payloads (F6.4): a quote read here is the quote a `quote.created`
 * event carried. The engine decides; the API only passes its inputs and its answer (ADR 0012).
 */
import { type Db, schema, type Tx, withTenant } from "@cpq-platform/db";
import {
  DraftDocumentSchema,
  type Evaluation,
  type PriceResult,
  type Selections,
  SelectionsSchema,
} from "@cpq-platform/engine";
import { and, asc, desc, eq, gt } from "drizzle-orm";
import type { ApiKeyPrincipal, ApiScope } from "./api-keys.ts";
import { configurationCode, configurationService, runEngine } from "./configurations.ts";
import { productInUse } from "./configurators.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { orgPricing } from "./price-lists.ts";
import { type QuoteEventKind, type QuoteStatus, quoteCode, quoteService, quoteStatus } from "./quotes.ts";
import { quoteEventData } from "./webhooks.ts";

const { configurations, modelVersions, products, quoteEvents } = schema;

/** The context a key acts with: its organization, as a sales person, on the `api` channel. */
export function apiContext(p: ApiKeyPrincipal): ServiceContext {
  return { organizationId: p.organizationId, userId: p.keyId, role: "sales", channel: "api" };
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
    q: { limit?: string | null; cursor?: string | null; status?: string | null },
    now = new Date(),
  ) {
    requireScope(who, "quotes:read");
    const ctx = apiContext(who);
    const limit = pageLimit(q.limit);
    const before = decodeCursor<number>(q.cursor, "number");
    const statuses: QuoteStatus[] = ["draft", "sent", "accepted", "declined", "expired"];
    if (q.status && !statuses.includes(q.status as QuoteStatus))
      throw new ServiceError("invalid", `status must be one of ${statuses.join(", ")}`, { field: "status" });
    const rows = (await quoteService.list(db, ctx, now)).filter(
      (r) => (before === null || r.number < before) && (!q.status || r.status === q.status),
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
      _number: r.number,
    }));
    const p = page(out, limit, (r) => r._number);
    return { ...p, data: p.data.map(({ _number, ...r }) => r) };
  },

  /** GET /v1/quotes/{id}: the quote's frozen snapshot (as in the webhooks) and its status. */
  async getQuote(db: Db, who: ApiKeyPrincipal, id: string, now = new Date()) {
    requireScope(who, "quotes:read");
    const ctx = apiContext(who);
    assertCan(ctx, "quote:create");
    return tenant(db, ctx, async (tx) => {
      const data = await quoteEventData(tx, id, quoteCode);
      const events = await tx
        .select({ kind: quoteEvents.kind, at: quoteEvents.at })
        .from(quoteEvents)
        .where(eq(quoteEvents.quoteId, id))
        .orderBy(asc(quoteEvents.at));
      const s = quoteStatus(events, now);
      return {
        ...data,
        status: s.status,
        sent_at: s.sentAt?.toISOString() ?? null,
        expires_at: s.expiresAt?.toISOString() ?? null,
        events: events.map((e) => ({ kind: e.kind, at: e.at.toISOString() })),
      };
    });
  },

  /**
   * POST /v1/quotes: issues a quote from a saved configuration, priced at today's date like the app's. The issuer
   * is the key's name. Only a complete, valid configuration with a price.
   */
  async createQuote(db: Db, who: ApiKeyPrincipal, input: unknown, now = new Date()) {
    requireScope(who, "quotes:write");
    const ctx = apiContext(who);
    const b = bodyObject(input);
    const configurationId = text(b, "configuration_id") as string;
    const created = await quoteService.create(db, ctx, {
      configurationId,
      date: today(now),
      issuer: { name: who.name },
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
};
