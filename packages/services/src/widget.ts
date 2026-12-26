/**
 * The configurator widget on the customer's site (F6.8, boards H1-H3, H8, G8, C8).
 *
 * The public side has no session: the organization comes from its slug in the widget's address and
 * nothing else, and only a product the organization put in its widget, on its latest published version,
 * can be configured or requested. The browser runs the engine for the live price; on a request the server
 * runs it again on the stored version and keeps that result (ADR 0012).
 *
 * What reaches the browser is cut down first (`forBrowser`): no price list when the price is hidden, and
 * otherwise only the public lists of the product valid on the day. Lists reserved to a customer never leave
 * the server.
 */

import { type Db, schema, type Tx, withTenant } from "@cpq-platform/db";
import {
  type DraftDocument,
  DraftDocumentSchema,
  type OrgPriceList,
  type PartLibrary,
  type Selections,
  SelectionsSchema,
} from "@cpq-platform/engine";
import { and, count, desc, eq, gt, max, sql } from "drizzle-orm";
import { capabilityService } from "./capabilities.ts";
import { configurationCode, configurationNumber, runEngine } from "./configurations.ts";
import { productInUse } from "./configurators.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { customerService } from "./customers.ts";
import { mayAll, notify } from "./notifications.ts";
import { findOrganization } from "./organization-settings.ts";
import { orgPriceListFor, orgPricing } from "./price-lists.ts";
import { countInHour } from "./request-limits.ts";
import { sceneService } from "./scene.ts";
import { emitEvent, siteRequestEventData } from "./webhooks.ts";

const { configurations, modelVersions, products, siteRequests, widgetSettings } = schema;

/** Who saved a configuration or a request that came from the widget. */
export const WIDGET_AUTHOR = "widget";

/**
 * Requests one email address may send in an hour, one internet address (a shop's tablet sends for many people), and
 * everyone together to one organization (F6.8.15).
 */
export const REQUESTS_PER_HOUR = 5;
export const REQUESTS_PER_ADDRESS = 20;
export const REQUESTS_PER_ORGANIZATION = 100;

/** Why the widget does not load (H8). */
export type WidgetUnavailable = "organization" | "disabled" | "product" | "not_published";

const unavailable = (reason: WidgetUnavailable) =>
  new ServiceError("not_found", `widget unavailable: ${reason}`, { reason });

export interface WidgetProduct {
  organizationId: string;
  organizationName: string;
  productId: string;
  productKey: string;
  productName: string;
  versionId: string;
  versionNumber: number;
  versionSha: string;
  document: DraftDocument;
  showPrice: boolean;
  allowedDomains: string[];
}

export interface WidgetSettingsView {
  enabled: boolean;
  showPrice: boolean;
  productIds: string[];
  allowedDomains: string[];
}

const DEFAULT_SETTINGS: WidgetSettingsView = { enabled: false, showPrice: false, productIds: [], allowedDomains: [] };

/** example.com, www.example.com, localhost:4000: a host name, optionally with a port, nothing else. */
const DOMAIN = /^(?=.{1,253}$)(localhost|([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63})(:\d{1,5})?$/;

/** Lower-cases and strips a scheme, path and trailing dot; refuses what is not a host name. */
export function normalizeDomain(input: string): string {
  const d = input
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, "")
    .replace(/[/?#].*$/, "")
    .replace(/\.$/, "");
  if (!DOMAIN.test(d)) throw new ServiceError("invalid", `not a domain: ${input}`);
  return d;
}

async function organizationBySlug(db: Db, slug: string) {
  const org = await findOrganization(db, slug);
  if (!org) throw unavailable("organization");
  return org;
}

async function settingsOf(tx: Tx): Promise<WidgetSettingsView> {
  const [s] = await tx.select().from(widgetSettings);
  return s
    ? { enabled: s.enabled, showPrice: s.showPrice, productIds: s.productIds, allowedDomains: s.allowedDomains }
    : DEFAULT_SETTINGS;
}

async function loadIn(tx: Tx, org: { id: string; name: string }, productKey: string): Promise<WidgetProduct> {
  const settings = await settingsOf(tx);
  // Off in C8, or switched off for the organization by the platform (F2.10): the same answer to the visitor.
  if (!settings.enabled || !(await capabilityService.enabled(tx, org.id, "widget", { scoped: true })))
    throw unavailable("disabled");
  const [p] = await tx
    .select()
    .from(products)
    .where(and(eq(products.key, productKey), productInUse));
  if (!p || !settings.productIds.includes(p.id)) throw unavailable("product");
  const [v] = await tx
    .select()
    .from(modelVersions)
    .where(eq(modelVersions.productId, p.id))
    .orderBy(desc(modelVersions.number))
    .limit(1);
  if (!v) throw unavailable("not_published");
  return {
    organizationId: org.id,
    organizationName: org.name,
    productId: p.id,
    productKey: p.key,
    productName: p.name,
    versionId: v.id,
    versionNumber: v.number,
    versionSha: v.documentSha256,
    document: DraftDocumentSchema.parse(v.document),
    showPrice: settings.showPrice,
    allowedDomains: settings.allowedDomains,
  };
}

export interface WidgetContact {
  name: string;
  email: string;
  phone: string | null;
  postcode: string | null;
  message: string | null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const optional = (v: unknown, maxLength: number, field: string): string | null => {
  if (v === undefined || v === null) return null;
  if (typeof v !== "string") throw new ServiceError("invalid", `${field} must be text`, { field });
  const t = v.trim();
  if (t.length > maxLength) throw new ServiceError("invalid", `${field} is too long`, { field });
  return t || null;
};

/** The H2 form as the browser sends it. Every check here is repeated in the browser for the messages. */
export function parseContact(input: unknown): WidgetContact {
  const i = (input ?? {}) as Record<string, unknown>;
  const name = optional(i.name, 200, "name");
  if (!name) throw new ServiceError("invalid", "name is required", { field: "name" });
  const email = optional(i.email, 254, "email");
  if (!email || !EMAIL.test(email)) throw new ServiceError("invalid", "email is not valid", { field: "email" });
  if (i.consent !== true) throw new ServiceError("invalid", "privacy consent is required", { field: "consent" });
  return {
    name,
    email,
    phone: optional(i.phone, 40, "phone"),
    postcode: optional(i.postcode, 20, "postcode"),
    message: optional(i.message, 2000, "message"),
  };
}

/**
 * The document the browser gets: the model, and the price lists it may see on `date`. None when the price
 * is hidden; otherwise the product's public lists (no customer) valid that day, the only ones the engine
 * could pick for an anonymous visitor anyway.
 */
export function forBrowser(document: DraftDocument, showPrice: boolean, date: string): DraftDocument {
  const priceLists = showPrice
    ? document.priceLists.filter(
        (l) =>
          l.productId === document.model.id &&
          l.customerId === undefined &&
          (l.validFrom === undefined || l.validFrom <= date) &&
          (l.validTo === undefined || date <= l.validTo),
      )
    : [];
  return { ...document, priceLists };
}

export const widgetService = {
  /**
   * H1: the product the widget configures, or why it is unavailable (H8). Goes to the browser, so its
   * document holds only the price lists `forBrowser` lets through on `date`.
   */
  async load(
    db: Db,
    p: { organizationSlug: string; productKey: string; date: string },
  ): Promise<WidgetProduct & { orgPriceList: OrgPriceList | null; library: PartLibrary | null }> {
    const org = await organizationBySlug(db, p.organizationSlug);
    const { w, orgPriceList } = await withTenant(db, { organizationId: org.id }, async (tx) => {
      const w = await loadIn(tx, org, p.productKey);
      // The organization's list for everyone (ADR 0020), as the request is priced; none when the price is hidden.
      return { w, orgPriceList: w.showPrice ? await orgPriceListFor(tx, null, p.date) : null };
    });
    // F3.10.6: the product drawn in 3D on the customer's site too, with its pack's part library, as in the app.
    // Read as the widget, read-only: only the product the organization put in its widget gets this far.
    const library = await sceneService.partLibrary(
      db,
      { organizationId: org.id, userId: WIDGET_AUTHOR, role: "sales", channel: "ui", readOnly: true },
      w.productId,
      w.versionId,
    );
    return { ...w, document: forBrowser(w.document, w.showPrice, p.date), orgPriceList, library };
  },

  /**
   * H2 → H3: saves the configuration (origin `widget`) and the request. The engine runs again here on the
   * version the browser configured; a configuration the engine calls invalid is not sent. `date` is the
   * price date. `address` is where the request comes from, counted for its limit when known.
   */
  async submit(
    db: Db,
    p: {
      organizationSlug: string;
      productKey: string;
      versionId: string;
      selections: unknown;
      contact: unknown;
      locale: string;
      date: string;
      address?: string | null;
    },
  ) {
    const selections = SelectionsSchema.safeParse(p.selections);
    if (!selections.success) throw new ServiceError("invalid", selections.error.message, { field: "selections" });
    const contact = parseContact(p.contact);
    const org = await organizationBySlug(db, p.organizationSlug);
    return withTenant(db, { organizationId: org.id }, async (tx) => {
      const w = await loadIn(tx, org, p.productKey);
      // A newer version published while the customer was configuring: they must see it before sending.
      if (w.versionId !== p.versionId) throw new ServiceError("conflict", "a newer version has been published");
      // A form sent over and over (a bot, a stuck button) stops at a few an hour per address.
      const [recent] = await tx
        .select({ n: count() })
        .from(siteRequests)
        .where(
          and(
            eq(sql`lower(${siteRequests.email})`, contact.email.toLowerCase()),
            gt(siteRequests.createdAt, sql`now() - interval '1 hour'`),
          ),
        );
      if ((recent?.n ?? 0) >= REQUESTS_PER_HOUR)
        throw new ServiceError("forbidden", "too many requests", { reason: "too_many", limit: "email" });
      // Counted in this transaction: a request refused further on leaves no count behind.
      if (p.address && !(await countInHour(tx, `widget|${org.id}|${p.address}`, REQUESTS_PER_ADDRESS)))
        throw new ServiceError("forbidden", "too many requests", { reason: "too_many", limit: "address" });
      if (!(await countInHour(tx, `widget|${org.id}`, REQUESTS_PER_ORGANIZATION)))
        throw new ServiceError("forbidden", "too many requests", {
          reason: "too_many",
          limit: "organization",
          organizationId: org.id,
        });
      const result = runEngine(w.document, selections.data as Selections, p.date, null, await orgPricing(tx, null));
      if (result.evaluation.status === "invalid")
        throw new ServiceError("invalid", "the configuration is not valid", { field: "selections" });
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext('configurations:' || current_setting('app.organization', true)))`,
      );
      const [{ last } = { last: 0 }] = await tx.select({ last: max(configurations.number) }).from(configurations);
      const [cfg] = await tx
        .insert(configurations)
        .values({
          organizationId: org.id,
          number: (last ?? 0) + 1,
          name: contact.name,
          source: "widget",
          productId: w.productId,
          modelVersionId: w.versionId,
          // The price above is the public one the visitor saw: the customer's own list, if any, is for their quote.
          customerId: await customerService.fromRequest(tx, org.id, contact, WIDGET_AUTHOR),
          selections: selections.data,
          status: result.evaluation.status,
          gross: result.price.ok ? result.price.gross : null,
          currency: result.price.ok ? result.price.currency : null,
          createdBy: WIDGET_AUTHOR,
          updatedBy: WIDGET_AUTHOR,
        })
        .returning();
      if (!cfg) throw new ServiceError("conflict", "configuration not saved");
      const [request] = await tx
        .insert(siteRequests)
        .values({
          organizationId: org.id,
          configurationId: cfg.id,
          ...contact,
          consentAt: new Date(),
          locale: p.locale,
        })
        .returning({ id: siteRequests.id });
      if (!request) throw new ServiceError("conflict", "request not saved");
      await emitEvent(tx, org.id, "request.created", await siteRequestEventData(tx, request.id));
      await notify(tx, org.id, {
        kind: "site_request",
        details: { requestId: request.id, name: contact.name, product: p.productKey },
        once: request.id,
        to: mayAll("quote:create"),
      });
      return {
        requestId: request.id,
        organizationId: org.id,
        code: configurationCode(cfg.number, cfg.createdAt),
        organizationName: org.name,
        email: contact.email,
        // The price leaves the server only where the organization shows it.
        gross: w.showPrice && cfg.gross !== null ? cfg.gross : null,
        currency: w.showPrice ? cfg.currency : null,
      };
    });
  },

  /**
   * Board H7: the choices a code from the confirmation email names, to go on with them. Only what was made in this
   * organization's widget for this product, and only choices: no name, no request, no price, and no words the
   * person wrote. Not found says nothing of which of these it was.
   */
  async resume(db: Db, p: { organizationSlug: string; productKey: string; code: string }): Promise<Selections> {
    const org = await organizationBySlug(db, p.organizationSlug);
    const wanted = configurationNumber(p.code);
    const missing = new ServiceError("not_found", "no configuration with this code", { reason: "code" });
    if (!wanted) throw missing;
    return withTenant(db, { organizationId: org.id, readOnly: true }, async (tx) => {
      const w = await loadIn(tx, org, p.productKey);
      const [c] = await tx
        .select()
        .from(configurations)
        .where(
          and(
            eq(configurations.number, wanted.number),
            eq(configurations.productId, w.productId),
            eq(configurations.source, "widget"),
          ),
        );
      if (!c || configurationCode(c.number, c.createdAt).slice(4, 8) !== wanted.yymm) throw missing;
      const written = new Set(w.document.model.attributes.filter((a) => a.type === "string").map((a) => a.id));
      const known = new Set(w.document.model.attributes.map((a) => a.id));
      return Object.fromEntries(
        Object.entries(c.selections as Selections).filter(([id]) => known.has(id) && !written.has(id)),
      );
    });
  },

  /**
   * The sites that may show the widget in a frame (Content-Security-Policy frame-ancestors): the domains the
   * organization allowed in C8, none when its widget is off or unknown.
   */
  async frameAncestors(db: Db, organizationSlug: string): Promise<string[]> {
    const org = await findOrganization(db, organizationSlug);
    if (!org) return [];
    const [settings, on] = await withTenant(
      db,
      { organizationId: org.id },
      async (tx) =>
        [await settingsOf(tx), await capabilityService.enabled(tx, org.id, "widget", { scoped: true })] as const,
    );
    if (!settings.enabled || !on) return [];
    // A local host is served over plain http while a site is being built; every other domain over https.
    return settings.allowedDomains.map((d) => (/^localhost(:\d+)?$/.test(d) ? `http://${d}` : `https://${d}`));
  },

  /** H8: the name the widget's own pages give the organization, when its widget is on (none otherwise). */
  async organizationName(db: Db, organizationSlug: string): Promise<string | null> {
    if ((await this.frameAncestors(db, organizationSlug)).length === 0) return null;
    return (await findOrganization(db, organizationSlug))?.name ?? null;
  },

  /** C8: the organization's settings, defaults when never saved. */
  async getSettings(db: Db, ctx: ServiceContext): Promise<WidgetSettingsView> {
    assertCan(ctx, "widget:manage");
    return withTenant(db, { organizationId: ctx.organizationId, readOnly: ctx.readOnly === true }, settingsOf);
  },

  /** C8: saves the settings. Products must belong to the organization; domains are normalized. */
  async saveSettings(db: Db, ctx: ServiceContext, input: WidgetSettingsView): Promise<WidgetSettingsView> {
    assertCan(ctx, "widget:manage");
    const allowedDomains = [...new Set(input.allowedDomains.map(normalizeDomain))];
    const productIds = [...new Set(input.productIds)];
    return withTenant(db, { organizationId: ctx.organizationId, readOnly: ctx.readOnly === true }, async (tx) => {
      for (const id of productIds) {
        const [p] = await tx.select({ id: products.id }).from(products).where(eq(products.id, id));
        if (!p) throw new ServiceError("invalid", `unknown product ${id}`, { field: "productIds" });
      }
      const values = {
        enabled: input.enabled,
        showPrice: input.showPrice,
        productIds,
        allowedDomains,
        updatedBy: ctx.userId,
        updatedAt: new Date(),
      };
      await tx
        .insert(widgetSettings)
        .values({ organizationId: ctx.organizationId, ...values })
        .onConflictDoUpdate({ target: widgetSettings.organizationId, set: values });
      return { enabled: values.enabled, showPrice: values.showPrice, productIds, allowedDomains };
    });
  },
};
