/**
 * Website requests (F6.8, board G8): what end customers sent from the widget, with the configuration they
 * made. A salesperson reads them, archives them or makes a quote from one, which marks it handled.
 */
import { type Db, schema, type Tx, withTenant } from "@cpq-platform/db";
import {
  compile,
  type DraftDocument,
  DraftDocumentSchema,
  describeVisual,
  type Selections,
  type VisualDescription,
} from "@cpq-platform/engine";
import { and, desc, eq, sql } from "drizzle-orm";
import { recordAudit } from "./audit.ts";
import { configurationCode, runEngine } from "./configurations.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { emailRecipients, settleNotifications } from "./notifications.ts";
import { orgPricing } from "./price-lists.ts";
import { quoteService } from "./quotes.ts";

const { configurations, member, modelVersions, organization, products, siteRequests, user } = schema;

export type SiteRequestStatus = "new" | "handled" | "archived";
export const SITE_REQUEST_STATUSES: readonly SiteRequestStatus[] = ["new", "handled", "archived"];

const tenant = <T>(db: Db, ctx: ServiceContext, fn: (tx: Tx) => Promise<T>) =>
  withTenant(db, { organizationId: ctx.organizationId, readOnly: ctx.readOnly === true }, fn);

/**
 * The size the model's drawing gives the configuration (its frame), when it has one. A frame that stands up, a
 * window's, has a height too: that, and not its thickness, is the other measure people know it by.
 */
export interface RequestSize {
  width: number;
  depth: number;
  height?: number;
  units: string;
}

export interface SiteRequestRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  postcode: string | null;
  message: string | null;
  status: SiteRequestStatus;
  createdAt: Date;
  configurationId: string;
  code: string;
  productName: string;
  productKey: string;
  size: RequestSize | null;
}

/**
 * What the email to the sellers carries for a new request (F6.8.13, board M4): the request, its configuration with the
 * engine's values on the stored version, and who it goes to.
 */
export interface SiteRequestNotice {
  request: SiteRequestRow & {
    gross: string | null;
    currency: string | null;
    versionNumber: number;
    versionSha: string;
    locale: string;
  };
  organizationName: string;
  /** The organization's address in the widget's link (`/embed/[org]/[product]`). */
  organizationSlug: string;
  /** The choices the person made, to open the configuration again (board M8). */
  selections: Selections;
  document: DraftDocument;
  /** The engine's values on the stored version: every choice, the defaults and the derived ones. */
  values: Selections;
  /** C8's «Le richieste arrivano a: Tutti i commerciali»; with no salesperson, the owners and admins. */
  recipients: { email: string; name: string }[];
}

/** Members whose role, in Better Auth's comma list, matches: and none of them banned. */
async function membersWith(tx: Tx, organizationId: string, roles: RegExp) {
  return tx
    .select({ userId: member.userId, email: user.email, name: user.name })
    .from(member)
    .innerJoin(user, eq(member.userId, user.id))
    .where(
      and(
        eq(member.organizationId, organizationId),
        sql`${member.role} ~ ${roles.source}`,
        sql`coalesce(${user.banned}, false) = false`,
      ),
    )
    .orderBy(user.email);
}

export interface SiteRequestView extends SiteRequestRow {
  /** Before VAT, at the terms of the price list that applies: what the configurator shows (G2). */
  net: string | null;
  currency: string | null;
  versionNumber: number;
  versionSha: string;
  /** The engine's verdict, run again on the stored version, and how long it took. */
  engine: { status: string; ms: number };
  /** The drawing as the engine places it, when the model has one. */
  visual: VisualDescription | null;
}

function sizeOf(v: VisualDescription | { error: string }): RequestSize | null {
  if ("error" in v) return null;
  const frame = v.parts.find((p) => p.part === "frame");
  const width = frame?.params.width;
  const depth = frame?.params.depth;
  const height = frame?.params.height;
  if (typeof width !== "number" || typeof depth !== "number") return null;
  return { width, depth, ...(typeof height === "number" ? { height } : {}), units: v.units };
}

const columns = {
  id: siteRequests.id,
  name: siteRequests.name,
  email: siteRequests.email,
  phone: siteRequests.phone,
  postcode: siteRequests.postcode,
  message: siteRequests.message,
  status: siteRequests.status,
  createdAt: siteRequests.createdAt,
  configurationId: siteRequests.configurationId,
  number: configurations.number,
  configurationCreatedAt: configurations.createdAt,
  selections: configurations.selections,
  customerId: configurations.customerId,
  productName: products.name,
  productKey: products.key,
  versionId: modelVersions.id,
  versionNumber: modelVersions.number,
  versionSha: modelVersions.documentSha256,
  document: modelVersions.document,
};

function query(tx: Tx) {
  return tx
    .select(columns)
    .from(siteRequests)
    .innerJoin(configurations, eq(configurations.id, siteRequests.configurationId))
    .innerJoin(products, eq(products.id, configurations.productId))
    .innerJoin(modelVersions, eq(modelVersions.id, configurations.modelVersionId));
}

type Joined = Awaited<ReturnType<typeof query>>[number];

function rowOf(r: Joined, size: RequestSize | null): SiteRequestRow {
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    postcode: r.postcode,
    message: r.message,
    status: r.status,
    createdAt: r.createdAt,
    configurationId: r.configurationId,
    code: configurationCode(r.number, r.configurationCreatedAt),
    productName: r.productName,
    productKey: r.productKey,
    size,
  };
}

async function setStatusIn(tx: Tx, ctx: ServiceContext, id: string, status: SiteRequestStatus) {
  const [row] = await tx
    .update(siteRequests)
    .set({ status, updatedBy: ctx.userId, updatedAt: new Date() })
    .where(eq(siteRequests.id, id))
    .returning({ id: siteRequests.id, name: siteRequests.name });
  if (!row) throw new ServiceError("not_found", "request not found");
  if (status !== "new") await settleNotifications(tx, "site_request", "requestId", id);
  await recordAudit(tx, ctx, {
    action: "site_request.status",
    subject: { type: "site_request", id: row.id, label: row.name },
    details: { status },
  });
}

export const siteRequestService = {
  /** G8: every request, newest first, each with its configuration's code, product and size. */
  async list(db: Db, ctx: ServiceContext): Promise<SiteRequestRow[]> {
    assertCan(ctx, "quote:read");
    return tenant(db, ctx, async (tx) => {
      const rows = await query(tx).orderBy(desc(siteRequests.createdAt));
      // One compile per version, however many requests were made on it.
      const compiled = new Map<string, ReturnType<typeof compile>>();
      return rows.map((r) => {
        let cm = compiled.get(r.versionId);
        if (!cm) {
          cm = compile((DraftDocumentSchema.parse(r.document) as DraftDocument).model);
          compiled.set(r.versionId, cm);
        }
        return rowOf(r, sizeOf(describeVisual(cm, r.selections as Selections)));
      });
    });
  },

  /** G8's detail: the request with its configuration, the engine run again on its version, and its drawing. */
  async get(db: Db, ctx: ServiceContext, id: string, date: string): Promise<SiteRequestView> {
    assertCan(ctx, "quote:read");
    return tenant(db, ctx, async (tx) => {
      const [r] = await query(tx).where(eq(siteRequests.id, id));
      if (!r) throw new ServiceError("not_found", "request not found");
      const document = DraftDocumentSchema.parse(r.document) as DraftDocument;
      const selections = r.selections as Selections;
      const pricing = await orgPricing(tx, r.customerId);
      const started = performance.now();
      const result = runEngine(document, selections, date, r.customerId, pricing);
      const ms = Math.max(1, Math.round(performance.now() - started));
      const visual = describeVisual(compile(document.model), selections);
      return {
        ...rowOf(r, sizeOf(visual)),
        net: result.price.ok ? result.price.net : null,
        currency: result.price.ok ? result.price.currency : null,
        versionNumber: r.versionNumber,
        versionSha: r.versionSha,
        engine: { status: result.evaluation.status, ms },
        visual: "error" in visual ? null : visual,
      };
    });
  },

  /**
   * F6.8.13: what the sellers' email needs, right after the widget saved the request. No session: called by the
   * widget's own action with the organization it sent the request to.
   */
  async notice(db: Db, p: { organizationId: string; requestId: string; date: string }): Promise<SiteRequestNotice> {
    return withTenant(db, { organizationId: p.organizationId }, async (tx) => {
      const [r] = await query(tx).where(eq(siteRequests.id, p.requestId));
      if (!r) throw new ServiceError("not_found", "request not found");
      const [locale] = await tx
        .select({ locale: siteRequests.locale })
        .from(siteRequests)
        .where(eq(siteRequests.id, p.requestId));
      const [org] = await tx
        .select({ name: organization.name, slug: organization.slug })
        .from(organization)
        .where(eq(organization.id, p.organizationId));
      const document = DraftDocumentSchema.parse(r.document) as DraftDocument;
      const selections = r.selections as Selections;
      // The price the widget showed and the request's detail shows: the organization's list for this customer.
      const result = runEngine(document, selections, p.date, r.customerId, await orgPricing(tx, r.customerId));
      const visual = describeVisual(compile(document.model), selections);
      const sales = await membersWith(tx, p.organizationId, /(^|,)\s*sales\s*(,|$)/);
      const everyone = sales.length ? sales : await membersWith(tx, p.organizationId, /(^|,)\s*(owner|admin)\s*(,|$)/);
      // Board C22: who turned this email off does not get it, and it does not go to someone else instead.
      const willing = new Set((await emailRecipients(tx, p.organizationId, "site_request")).map((r) => r.userId));
      const recipients = everyone.filter((r) => willing.has(r.userId)).map(({ email, name }) => ({ email, name }));
      return {
        request: {
          ...rowOf(r, sizeOf(visual)),
          gross: result.price.ok ? result.price.gross : null,
          currency: result.price.ok ? result.price.currency : null,
          versionNumber: r.versionNumber,
          versionSha: r.versionSha,
          locale: locale?.locale ?? "it",
        },
        organizationName: org?.name ?? "",
        organizationSlug: org?.slug ?? "",
        selections,
        document,
        values: result.evaluation.values as Selections,
        recipients,
      };
    });
  },

  /** Archive a request, or bring it back among the new or the handled ones. */
  async setStatus(db: Db, ctx: ServiceContext, id: string, status: SiteRequestStatus) {
    assertCan(ctx, "quote:create");
    if (!SITE_REQUEST_STATUSES.includes(status)) throw new ServiceError("invalid", `unknown status ${status}`);
    return tenant(db, ctx, (tx) => setStatusIn(tx, ctx, id, status));
  },

  /** "Crea preventivo": a quote from the request's configuration; the request is then handled. */
  async quote(db: Db, ctx: ServiceContext, id: string, p: { date: string; issuer: { name: string } }) {
    assertCan(ctx, "quote:create");
    const [r] = await tenant(db, ctx, (tx) =>
      tx.select({ configurationId: siteRequests.configurationId }).from(siteRequests).where(eq(siteRequests.id, id)),
    );
    if (!r) throw new ServiceError("not_found", "request not found");
    const quote = await quoteService.create(db, ctx, { configurationId: r.configurationId, ...p });
    await tenant(db, ctx, (tx) => setStatusIn(tx, ctx, id, "handled"));
    return quote;
  },
};
