/**
 * Product models (Fetta A steps 2–5): create a product, edit its draft only through commands
 * (ADR 0004), check it with the engine, run its test cases, ask for review, approve, publish an
 * immutable version. Every function takes the ServiceContext; RLS does the tenant filter.
 */
import { createHash } from "node:crypto";
import { type Db, schema, type Tx, withTenant } from "@cpq-platform/db";
import {
  applyCommand,
  checkDraft,
  commandsFor,
  compile,
  type DraftDiagnostic,
  type DraftDocument,
  DraftDocumentSchema,
  diffVersions,
  emptyDraft,
  evaluate,
  importCommands,
  type LocalizedText,
  migrateModel,
  neverFired,
  replay,
  runTestCase,
  SchemaVersionError,
  type Selections,
  SelectionsSchema,
  type Simulation,
  simulate,
  type TestCase,
  TestCaseSchema,
  type TestResult,
  textIn,
  type VersionDiff,
} from "@cpq-platform/engine";
import { and, asc, desc, eq, gt, inArray, isNotNull, lte, max, sql } from "drizzle-orm";
import { type AuditAction, recordAudit } from "./audit.ts";
import { capabilityService } from "./capabilities.ts";
import { openConfiguratorOf, productInUse, who } from "./configurators.ts";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import { adoptPackTables } from "./data-tables.ts";
import { tellByEmail } from "./notice-events.ts";
import { mayAll, notify, settleNotifications } from "./notifications.ts";
import { packCatalogue } from "./packs.ts";
import { personLabel } from "./people.ts";
import { asProduct, freeTemplateKey, templateOf } from "./templates.ts";
import { emitEvent } from "./webhooks.ts";

const {
  products,
  modelDrafts,
  modelDraftCommands,
  modelVersions,
  modelVersionDeprecations,
  modelTestCases,
  modelTestRuns,
  auditLog,
  configurations,
} = schema;

const KEY = /^[a-z][a-z0-9_]*$/;

const tenant = <T>(db: Db, ctx: ServiceContext, fn: (tx: Tx) => Promise<T>) =>
  withTenant(db, { organizationId: ctx.organizationId, readOnly: ctx.readOnly === true }, fn);

/** The draft to look at. It takes no lock: a support access reads in a read-only transaction, where one is refused. */
export async function draftToRead(tx: Tx, productId: string) {
  const [d] = await tx.select().from(modelDrafts).where(eq(modelDrafts.productId, productId));
  if (!d) throw new ServiceError("not_found", "draft not found");
  return d;
}

/** The draft to change, locked until the change is in. */
export async function draftOf(tx: Tx, productId: string) {
  const [d] = await tx.select().from(modelDrafts).where(eq(modelDrafts.productId, productId)).for("update");
  if (!d) throw new ServiceError("not_found", "draft not found");
  return d;
}

export const doc = (x: unknown): DraftDocument => DraftDocumentSchema.parse(x);

async function productRow(tx: Tx, productId: string) {
  const [p] = await tx.select().from(products).where(eq(products.id, productId));
  if (!p) throw new ServiceError("not_found", "product not found");
  return p;
}

/** An entry about a product: its name as label, its key in the details (the UI shows it as the code, PB-300). */
export async function productAudit(
  tx: Tx,
  ctx: ServiceContext,
  productId: string,
  action: AuditAction,
  details: Record<string, unknown>,
) {
  const [p] = await tx
    .select({ name: products.name, key: products.key })
    .from(products)
    .where(eq(products.id, productId));
  // Whatever happens to a draft in review ends the wait for a yes; asking again tells the approvers again.
  if (action !== "model.read") await settleNotifications(tx, "review_requested", "productId", productId);
  await recordAudit(tx, ctx, {
    action,
    subject: { type: "product", id: productId, label: p?.name ?? null },
    details: { key: p?.key, ...details },
  });
}

/** What a review notice names: the product, its draft and the version it would become. */
async function reviewSubject(tx: Tx, productId: string, draft: number) {
  const [p] = await tx
    .select({ key: products.key, last: max(modelVersions.number) })
    .from(products)
    .leftJoin(modelVersions, eq(modelVersions.productId, products.id))
    .where(eq(products.id, productId))
    .groupBy(products.id, products.key);
  return { productId, product: p?.key ?? "", draft, version: (p?.last ?? 0) + 1 };
}

/** The row a write with RETURNING must give back. */
function one<T>(rows: T[]): T {
  const [row] = rows;
  if (row === undefined) throw new ServiceError("not_found", "row not found");
  return row;
}

export interface DraftView {
  id: string;
  productId: string;
  /** Draft #N across the workspace. */
  number: number;
  status: "editing" | "in_review" | "approved";
  baseVersionId: string | null;
  /** The published version it is still equal to: nothing has been changed, so for a person there is no draft yet. */
  unchangedFrom: number | null;
  document: DraftDocument;
  commandCount: number;
  /** Of those, eve's proposals a person accepted (board D32: «comprese le 2 proposte di eve accettate»). */
  eveCount: number;
  /** Changes undo took off that redo can put back. */
  redoCount: number;
  publishable: boolean;
  diagnostics: DraftDiagnostic[];
  reviewRequestedBy: string | null;
  approvedBy: string | null;
  /** Who approved it, by name (board D27: «Approvata da Giulia Neri»). */
  approvedByName: string | null;
  /** The first 7 characters of the document's hash: what publishing signs (board D27: «Firma»). */
  sha: string;
  /**
   * One person alone can approve in this workspace (a single owner or admin): they may approve the review they asked
   * for, saying so, rather than never publishing anything (Luca, 2026-12-22).
   */
  soleApprover: boolean;
}

/** How far back, and how many of the latest saved configurations, `ruleActivity` looks at. */
const ACTIVITY_DAYS = 90;
const ACTIVITY_LIMIT = 300;

/** Wireframe D38: which Rules nothing sets off, and what was tried. */
export interface RuleActivity {
  tests: number;
  configurations: number;
  /** Rule ids, in the model's order. */
  never: string[];
}

export interface ChangeAuthor {
  /** null: no longer a member. */
  by: string | null;
  channel: "ui" | "eve" | "mcp" | "pack";
  at: Date;
}

/** Wireframe D40: what goes with the differences between two versions. */
export interface ChangeFacts {
  /** The note the later version was published with. */
  note: string | null;
  /** By the diff's element key: who touched it last. */
  authors: Record<string, ChangeAuthor>;
  /** The test cases that pass on one side only; `passed` is on the later one. */
  tests: { id: string; name: string; passed: boolean }[];
}

/** Wireframe D11: the draft and the published versions of a product, newest first. */
export interface DraftSimulation {
  draft: number;
  /** The selections the engine ran, without unknown attributes. */
  selections: Selections;
  simulation: Simulation;
  /** How long the engine took, in whole milliseconds (at least 1). */
  ms: number;
}

export interface VersionHistory {
  /** null: nothing has been changed since the last publication. */
  draft: {
    number: number;
    status: "editing" | "in_review" | "approved";
    sha: string;
    /** Who approved it (board D27: «Approvata da»); null before approval. */
    approvedBy: string | null;
  } | null;
  versions: {
    id: string;
    number: number;
    /** The first 7 characters of the document's hash. */
    sha: string;
    approvedBy: string | null;
    publishedAt: Date;
    note: string | null;
    configurations: number;
    /** Set once the version is deprecated (D28): from which day, and the version to use instead. */
    deprecated: { from: string; replacedBy: number } | null;
  }[];
}

/** Deprecating a published version (wireframe D28): from a day on, new configurations use `replacedBy` instead. */
export interface DeprecateVersionInput {
  versionId: string;
  /** The first day new configurations may no longer use it, YYYY-MM-DD. */
  from: string;
  replacedBy: string;
  /** Tell the sellers with configurations saved on it. */
  notify: boolean;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A row of the catalogue (wireframe D1): the product with where its model stands. */
export interface ProductSummary {
  id: string;
  key: string;
  name: string;
  /** The configurator (product line) it belongs to. */
  configuratorId: string;
  /** The latest published version's number, null if never published. */
  published: number | null;
  /** The open draft: null when it holds no change since its base. */
  draft: {
    number: number;
    status: DraftView["status"];
    changes: number;
    byEve: boolean;
    /** How many of the changes are eve's, each accepted by a person (board K5: «12 proposte accettate»). */
    eveChanges: number;
    /** Who asked for the review, by name: null while the draft is still being edited. */
    requestedBy: string | null;
  } | null;
  /** The test cases run against the draft. */
  tests: { passed: number; total: number };
  /** The last change: the draft's, or the last publication's. */
  updatedAt: Date;
}

/** One line of a product's recent activity (wireframe D2). */
export type ProductActivity =
  | {
      kind: "change";
      command: string;
      subject: string;
      target: string;
      /** Null for who is no longer a member: the page says so. */
      by: string | null;
      channel: "ui" | "eve" | "mcp" | "pack";
      at: Date;
      draft: number;
    }
  | { kind: "publish"; version: number; by: string | null; at: Date };

/** A product's overview (wireframe D2): draft, published version, the model in numbers, activity, tests. */
export interface ProductOverview {
  id: string;
  key: string;
  name: string;
  draft: {
    number: number;
    status: DraftView["status"];
    base: number | null;
    changes: number;
    errors: number;
    warnings: number;
    last: { by: string | null; channel: "ui" | "eve" | "mcp" | "pack"; at: Date } | null;
  };
  published: { number: number; sha: string; at: Date; approvedBy: string | null; configurations: number } | null;
  numbers: {
    modules: number;
    attributes: number;
    rules: number;
    constraints: number;
    formulas: number;
    prices: number;
  };
  activity: ProductActivity[];
  tests: { passed: number; total: number };
}

/** The channel a model command is logged with. The REST API reads published models and never edits one. */
/**
 * One change to a product's draft, inside the caller's transaction: replayed by the engine, logged with its author,
 * audited. A draft in review goes back to editing. Also used when a data table changes (ADR 0023).
 */
export async function commitCommand(tx: Tx, ctx: ServiceContext, productId: string, command: unknown) {
  const d = await draftOf(tx, productId);
  const r = applyCommand(doc(d.document), command);
  if (!r.ok) throw new ServiceError(r.code === "not_found" ? "not_found" : "invalid", r.message, { code: r.code });
  const [{ last } = { last: null }] = await tx
    .select({ last: max(modelDraftCommands.seq) })
    .from(modelDraftCommands)
    .where(eq(modelDraftCommands.draftId, d.id));
  await tx.insert(modelDraftCommands).values({
    organizationId: ctx.organizationId,
    draftId: d.id,
    seq: (last ?? 0) + 1,
    command: command as object,
    authorId: ctx.userId,
    channel: commandChannel(ctx),
  });
  const next = one(
    await tx
      .update(modelDrafts)
      .set({ document: r.document, redo: [], ...backToEditing(ctx) })
      .where(eq(modelDrafts.id, d.id))
      .returning(),
  );
  await productAudit(tx, ctx, productId, "model.change", { draft: d.number, command });
  return next;
}

function commandChannel(ctx: ServiceContext): "ui" | "eve" | "mcp" {
  if (ctx.channel === "api") throw new ServiceError("forbidden", "the API does not edit models");
  return ctx.channel;
}

/**
 * What a proposed change would do (F4.12.2, board F5), worked out by the engine on the draft as it would be: the
 * elements it changes, the test cases it would make fail, and the configurations saved lately that would come out
 * differently (another status, or another set of violations and warnings).
 */
export interface CommandEffect {
  changes: { change: "added" | "modified" | "removed"; kind: string; id: string; fields?: string[] }[];
  tests: { total: number; passed: number; failing: { id: string; name: string }[] };
  /** `tried` false: the draft as it would be is not one the engine can run, so the configurations were not tried. */
  configurations: { checked: number; tried: boolean; touched: number; invalid: number; warned: number };
}

/** What the engine says of a proposed change (eve, ADR 0002). */
export type CommandPreview =
  | { accepted: false; code: string; reason: string }
  | { accepted: true; publishable: boolean; diagnostics: DraftDiagnostic[]; effect: CommandEffect };

export const modelService = {
  /** Every product in use (not archived, nor its configurator), by name: the sidebar's count, the widget's choice. */
  async listProducts(db: Db, ctx: ServiceContext) {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, (tx) => tx.select().from(products).where(productInUse).orderBy(asc(products.name)));
  },

  /** The catalogue: every product with its published version, open draft and tests, newest change first. */
  async listProductSummaries(db: Db, ctx: ServiceContext): Promise<ProductSummary[]> {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => {
      const [rows, versions, drafts, commands, people] = await Promise.all([
        tx.select().from(products).where(productInUse),
        tx
          .select({
            productId: modelVersions.productId,
            number: max(modelVersions.number),
            at: max(modelVersions.publishedAt),
          })
          .from(modelVersions)
          .groupBy(modelVersions.productId),
        tx.select().from(modelDrafts),
        tx
          .select({
            draftId: modelDraftCommands.draftId,
            seq: modelDraftCommands.seq,
            channel: modelDraftCommands.channel,
          })
          .from(modelDraftCommands),
        tx
          .select({ id: schema.user.id, name: personLabel })
          .from(schema.member)
          .innerJoin(schema.user, eq(schema.member.userId, schema.user.id))
          .where(eq(schema.member.organizationId, ctx.organizationId)),
      ]);
      const summaries = await Promise.all(
        rows.map(async (p): Promise<ProductSummary> => {
          const v = versions.find((x) => x.productId === p.id);
          const d = drafts.find((x) => x.productId === p.id);
          const log = d ? commands.filter((c) => c.draftId === d.id).sort((a, b) => a.seq - b.seq) : [];
          const results = d ? await runAll(tx, p.id, doc(d.document)) : [];
          const changed = log.length > 0 || (d !== undefined && d.status !== "editing");
          const times = [p.createdAt, d?.updatedAt, v?.at].filter((t): t is Date => t instanceof Date);
          return {
            id: p.id,
            key: p.key,
            name: p.name,
            configuratorId: p.configuratorId,
            published: v?.number ?? null,
            draft:
              d && changed
                ? {
                    number: d.number,
                    status: d.status,
                    changes: log.length,
                    byEve: log[0]?.channel === "eve",
                    eveChanges: log.filter((c) => c.channel === "eve").length,
                    requestedBy: people.find((u) => u.id === d.reviewRequestedBy)?.name ?? null,
                  }
                : null,
            tests: { passed: results.filter((r) => r.result.passed).length, total: results.length },
            updatedAt: new Date(Math.max(...times.map((t) => t.getTime()))),
          };
        }),
      );
      return summaries.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
    });
  },

  /** Drafts waiting for a reviewer: the sidebar's "Revisioni" count. */
  async countInReview(db: Db, ctx: ServiceContext): Promise<number> {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => {
      const [row] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(modelDrafts)
        .where(eq(modelDrafts.status, "in_review"));
      return row?.n ?? 0;
    });
  },

  /** A product at a glance (wireframe D2). */
  async getOverview(db: Db, ctx: ServiceContext, productId: string): Promise<ProductOverview> {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => {
      const [p] = await tx.select().from(products).where(eq(products.id, productId));
      if (!p) throw new ServiceError("not_found", "product not found");
      const d = await draftToRead(tx, productId);
      const [versions, log, people, saved] = await Promise.all([
        tx
          .select()
          .from(modelVersions)
          .where(eq(modelVersions.productId, productId))
          .orderBy(desc(modelVersions.number)),
        tx
          .select()
          .from(modelDraftCommands)
          .where(eq(modelDraftCommands.draftId, d.id))
          .orderBy(desc(modelDraftCommands.seq)),
        tx
          .select({ id: schema.user.id, name: personLabel })
          .from(schema.member)
          .innerJoin(schema.user, eq(schema.member.userId, schema.user.id))
          .where(eq(schema.member.organizationId, ctx.organizationId)),
        tx
          .select({ version: schema.configurations.modelVersionId, n: sql<number>`count(*)::int` })
          .from(schema.configurations)
          .where(eq(schema.configurations.productId, productId))
          .groupBy(schema.configurations.modelVersionId),
      ]);
      const name = (id: string) => people.find((u) => u.id === id)?.name ?? null;
      const document = doc(d.document);
      const verdict = checkDraft(document);
      const results = await runAll(tx, productId, document);
      const v = versions[0];
      const m = document.model;
      // The draft's latest changes, then the last publication: what a modeler reads first.
      const release = versions[0];
      const activity: ProductActivity[] = [
        ...log.slice(0, release ? 2 : 3).map((c) => ({
          kind: "change" as const,
          command: (c.command as { type: string }).type,
          subject: subjectOf(c.command, release ? [document, doc(release.document)] : [document]),
          target: targetOf(c.command),
          by: name(c.authorId),
          channel: c.channel,
          at: c.createdAt,
          draft: d.number,
        })),
        ...(release
          ? [
              {
                kind: "publish" as const,
                version: release.number,
                by: name(release.publishedBy),
                at: release.publishedAt,
              },
            ]
          : []),
      ];
      const last = log[0];
      return {
        id: p.id,
        key: p.key,
        name: p.name,
        draft: {
          number: d.number,
          status: d.status,
          base: v?.number ?? null,
          changes: log.length,
          errors: verdict.diagnostics.filter((x) => x.level === "error").length,
          warnings: verdict.diagnostics.filter((x) => x.level === "warning").length,
          last: last ? { by: name(last.authorId), channel: last.channel, at: last.createdAt } : null,
        },
        published: v
          ? {
              number: v.number,
              sha: v.documentSha256.slice(0, 7),
              at: v.publishedAt,
              approvedBy: name(v.approvedBy),
              configurations: saved.find((c) => c.version === v.id)?.n ?? 0,
            }
          : null,
        numbers: {
          modules: m.modules.length,
          attributes: m.attributes.length,
          rules: m.rules.length,
          constraints: m.constraints.length,
          formulas: m.formulas.length,
          prices: document.priceLists.reduce((n, l) => n + l.rules.length, 0),
        },
        activity,
        tests: { passed: results.filter((r) => r.result.passed).length, total: results.length },
      };
    });
  },

  /** Creates a product with an empty draft in a configurator. `key` is the model id the engine sees. */
  async createProduct(db: Db, ctx: ServiceContext, p: { configuratorId: string; key: string; name: string }) {
    assertCan(ctx, "model:edit");
    if (!KEY.test(p.key)) throw new ServiceError("invalid", "key must be snake_case");
    if (!p.name.trim()) throw new ServiceError("invalid", "name is required");
    return tenant(db, ctx, async (tx) => {
      const configurator = await openConfiguratorOf(tx, p.configuratorId);
      const [existing] = await tx.select({ id: products.id }).from(products).where(eq(products.key, p.key));
      if (existing) throw new ServiceError("conflict", `a product with key "${p.key}" already exists`);
      const product = one(
        await tx
          .insert(products)
          .values({
            organizationId: ctx.organizationId,
            configuratorId: configurator.id,
            key: p.key,
            name: p.name.trim(),
            createdBy: ctx.userId,
          })
          .returning(),
      );
      const base = emptyDraft(p.key, p.name.trim());
      await tx.insert(modelDrafts).values({
        organizationId: ctx.organizationId,
        productId: product.id,
        number: await nextDraftNumber(tx),
        baseDocument: base,
        document: base,
        updatedBy: ctx.userId,
      });
      await recordAudit(tx, ctx, {
        action: "product.created",
        subject: { type: "product", id: product.id, label: product.name },
        details: { key: product.key },
      });
      return product;
    });
  },

  /**
   * Board D22: the product's name. The catalogue shows it at once; the draft takes it too (product.rename), so the
   * next published version carries it. The code is the model id the engine and the API use, and never changes.
   */
  async renameProduct(db: Db, ctx: ServiceContext, productId: string, name: string): Promise<DraftView> {
    assertCan(ctx, "model:edit");
    const label = name.trim();
    if (!label) throw new ServiceError("invalid", "name is required");
    await tenant(db, ctx, async (tx) => {
      await productRow(tx, productId);
      await tx.update(products).set({ name: label }).where(eq(products.id, productId));
    });
    return modelService.applyCommand(db, ctx, productId, { type: "product.rename", label });
  },

  /**
   * Board D22: archives a product. It leaves the catalogue, the product choice and the widget; its configurations,
   * quotes and published versions stay readable, so every quote stays reproducible. Restorable.
   */
  async archiveProduct(db: Db, ctx: ServiceContext, productId: string) {
    assertCan(ctx, "model:edit");
    return tenant(db, ctx, async (tx) => {
      const p = await productRow(tx, productId);
      if (p.archivedAt) throw new ServiceError("conflict", "product already archived");
      await tx
        .update(products)
        .set({ archivedAt: new Date(), archivedBy: ctx.userId })
        .where(eq(products.id, productId));
      await recordAudit(tx, ctx, {
        action: "product.archived",
        subject: { type: "product", id: productId, label: p.name },
      });
    });
  },

  /** The catalogue's «Archiviati»: an archived product back in use. */
  async restoreProduct(db: Db, ctx: ServiceContext, productId: string) {
    assertCan(ctx, "model:edit");
    return tenant(db, ctx, async (tx) => {
      const p = await productRow(tx, productId);
      if (!p.archivedAt) throw new ServiceError("conflict", "product is not archived");
      await tx.update(products).set({ archivedAt: null, archivedBy: null }).where(eq(products.id, productId));
      await recordAudit(tx, ctx, {
        action: "product.restored",
        subject: { type: "product", id: productId, label: p.name },
      });
    });
  },

  /** The archived products, newest first, with who archived them. */
  async listArchivedProducts(db: Db, ctx: ServiceContext) {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => {
      const rows = await tx
        .select()
        .from(products)
        .where(isNotNull(products.archivedAt))
        .orderBy(desc(products.archivedAt));
      const people = rows.some((p) => p.archivedBy)
        ? await tx
            .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email })
            .from(schema.member)
            .innerJoin(schema.user, eq(schema.member.userId, schema.user.id))
            .where(eq(schema.member.organizationId, ctx.organizationId))
        : [];
      return rows.map((p) => ({
        id: p.id,
        key: p.key,
        name: p.name,
        archived: { at: p.archivedAt as Date, by: who(people.find((u) => u.id === p.archivedBy)) },
      }));
    });
  },

  /** The Industry Packs a product can start from (ADR 0011): published versions only (ADR 0017). */
  async listPacks(db: Db, ctx: ServiceContext) {
    assertCan(ctx, "model:read");
    const taken = new Set(
      (await tenant(db, ctx, (tx) => tx.select({ key: products.key }).from(products))).map((p) => p.key),
    );
    return (await packCatalogue(db, ctx.organizationId)).map((p) => ({
      id: p.id,
      sector: p.packId,
      packName: p.packName,
      version: p.version,
      key: p.document.model.id,
      /** The first code still free for a new product from this template: its own, else finestra_2, finestra_3… */
      freeKey: freeTemplateKey(p.document.model.id, taken),
      label: p.document.model.label,
      modules: p.document.model.modules.length,
      attributes: p.document.model.attributes.length,
      rules: p.document.model.rules.length + p.document.model.constraints.length,
    }));
  },

  /**
   * Creates a product from an Industry Pack. The pack enters the draft as commands (ADR 0004), in
   * one transaction, so the history shows each piece and undo works as for any other change. The
   * product is a copy: a later version of the pack never changes it.
   */
  async createFromPack(
    db: Db,
    ctx: ServiceContext,
    p: { configuratorId: string; packId: string; name?: string; key?: string },
  ) {
    assertCan(ctx, "model:edit");
    const pack = (await packCatalogue(db, ctx.organizationId)).find((x) => x.id === p.packId);
    if (!pack) throw new ServiceError("not_found", `no pack "${p.packId}"`);
    // A template can start more than one product: the code is the template's own or carries it before a "_"
    // (finestra_2), so a newer version of the pack still finds the template it came from (pack updates, scene).
    const template = pack.document.model.id;
    const key = p.key?.trim() || template;
    if (!KEY.test(key)) throw new ServiceError("invalid", "key must be snake_case");
    if (templateOf(key, [template]) !== template)
      throw new ServiceError(
        "invalid",
        `a product from template "${template}" has the code "${template}" or "${template}_…"`,
      );
    const name = p.name?.trim() || pack.document.model.label;
    const from = asProduct(pack.document, key);
    const commands = commandsFor({ ...from, model: { ...from.model, label: name } });
    const base = emptyDraft(key, name);
    const built = replay(base, commands);
    if (!built.ok) throw new ServiceError("invalid", built.message);
    return tenant(db, ctx, async (tx) => {
      const configurator = await openConfiguratorOf(tx, p.configuratorId);
      // A configurator's products start from its own sector's templates (D21).
      if (configurator.sector !== null && configurator.sector !== pack.packId)
        throw new ServiceError("invalid", `"${p.packId}" is not a template of the configurator's sector`);
      const [existing] = await tx.select({ id: products.id }).from(products).where(eq(products.key, key));
      if (existing) throw new ServiceError("conflict", `a product with key "${key}" already exists`);
      const product = one(
        await tx
          .insert(products)
          .values({
            organizationId: ctx.organizationId,
            configuratorId: configurator.id,
            key,
            name,
            sourcePack: pack.source,
            createdBy: ctx.userId,
          })
          .returning(),
      );
      const draft = one(
        await tx
          .insert(modelDrafts)
          .values({
            organizationId: ctx.organizationId,
            productId: product.id,
            number: await nextDraftNumber(tx),
            baseDocument: base,
            document: built.document,
            updatedBy: ctx.userId,
          })
          .returning(),
      );
      await tx.insert(modelDraftCommands).values(
        commands.map((command, i) => ({
          organizationId: ctx.organizationId,
          draftId: draft.id,
          seq: i + 1,
          command,
          authorId: ctx.userId,
          channel: commandChannel(ctx),
        })),
      );
      await adoptPackTables(tx, ctx, product.id, pack.packId, built.document.model.tables);
      await recordAudit(tx, ctx, {
        action: "product.created",
        subject: { type: "product", id: product.id, label: product.name },
        details: { key, pack: pack.source, draft: draft.number },
      });
      return product;
    });
  },

  async getDraft(db: Db, ctx: ServiceContext, productId: string): Promise<DraftView> {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => view(tx, await draftToRead(tx, productId)));
  },

  /**
   * The one door for every model change (UI, eve, MCP). A change after review or approval
   * sends the draft back to editing: an approval covers the exact document that was approved.
   */
  async applyCommand(db: Db, ctx: ServiceContext, productId: string, command: unknown): Promise<DraftView> {
    assertCan(ctx, "model:edit");
    return tenant(db, ctx, async (tx) => {
      // eve and MCP change a model only while the platform has them on for the organization (F2.10).
      if (ctx.channel !== "ui") await capabilityService.require(tx, ctx.organizationId, ctx.channel, { scoped: true });
      return view(tx, await commitCommand(tx, ctx, productId, command));
    });
  },

  /**
   * eve proposes, the engine decides (ADR 0002): one change tried on the draft without saving it. The same engine
   * step as {@link applyCommand}: a change it refuses comes back with its reason, an accepted one with what the
   * engine then finds in the draft. Nothing is written; a person accepts the proposal in the app.
   */
  async previewCommand(db: Db, ctx: ServiceContext, productId: string, command: unknown): Promise<CommandPreview> {
    assertCan(ctx, "model:edit");
    return tenant(db, ctx, async (tx) => {
      if (ctx.channel !== "ui") await capabilityService.require(tx, ctx.organizationId, ctx.channel, { scoped: true });
      const d = await draftToRead(tx, productId);
      const r = applyCommand(doc(d.document), command);
      if (!r.ok) return { accepted: false, code: r.code, reason: r.message };
      const verdict = checkDraft(r.document);
      const before = doc(d.document);
      return {
        accepted: true,
        publishable: verdict.publishable,
        diagnostics: verdict.diagnostics,
        effect: await effectOf(tx, productId, before, r.document),
      };
    });
  },

  /** Undo: drop the last command and rebuild the draft from its base. */
  /**
   * Wireframe D32: drops every change of the draft, eve's accepted proposals included, and starts it again from its
   * base (the latest published version, or empty). The published versions do not change; nothing can be redone.
   */
  async discardDraft(db: Db, ctx: ServiceContext, productId: string): Promise<DraftView> {
    assertCan(ctx, "model:edit");
    return tenant(db, ctx, async (tx) => {
      const d = await draftOf(tx, productId);
      const log = await commandsOf(tx, d.id);
      if (!log.length) throw new ServiceError("conflict", "nothing to discard");
      await tx.delete(modelDraftCommands).where(eq(modelDraftCommands.draftId, d.id));
      const next = one(
        await tx
          .update(modelDrafts)
          .set({ document: d.baseDocument, redo: [], packUpdate: null, ...backToEditing(ctx) })
          .where(eq(modelDrafts.id, d.id))
          .returning(),
      );
      await productAudit(tx, ctx, productId, "model.discarded", { draft: d.number, changes: log.length });
      return view(tx, next);
    });
  },

  /**
   * Board D33: what a model file holds, read by the engine's schema, before anything is imported. A file the schema
   * refuses is an "invalid" whose details say where (`issues`) or which schema version it asks for (`schema`).
   */
  async readModelFile(ctx: ServiceContext, file: unknown): Promise<ModelFile> {
    assertCan(ctx, "model:edit");
    const { model } = modelFileOf(file);
    return { schema: model.schemaVersion, rules: model.rules.length, modules: model.modules.length };
  },

  /**
   * Board D33 "Crea la bozza": the file's model becomes the draft's, as commands of who imports it, so it is checked,
   * undone, reviewed and published like any other change. Only over a draft with no changes of its own: an import never
   * covers work in progress.
   */
  async importModel(db: Db, ctx: ServiceContext, productId: string, file: unknown): Promise<DraftView> {
    assertCan(ctx, "model:edit");
    const wanted = modelFileOf(file);
    const channel = commandChannel(ctx);
    return tenant(db, ctx, async (tx) => {
      const d = await draftOf(tx, productId);
      if ((await commandsOf(tx, d.id)).length || d.status !== "editing" || d.packUpdate !== null)
        throw new ServiceError("conflict", "the draft has changes of its own", { open: d.number });
      const mine = doc(d.document);
      const commands = importCommands(mine, wanted);
      if (!commands.length) throw new ServiceError("conflict", "the draft already is this model", { same: true });
      const built = replay(mine, commands);
      if (!built.ok) throw new ServiceError("invalid", built.message, { index: built.index });
      await tx.insert(modelDraftCommands).values(
        commands.map((command, i) => ({
          organizationId: ctx.organizationId,
          draftId: d.id,
          seq: i + 1,
          command: command as object,
          authorId: ctx.userId,
          channel,
        })),
      );
      const next = one(
        await tx
          .update(modelDrafts)
          .set({ document: built.document, redo: [], ...backToEditing(ctx) })
          .where(eq(modelDrafts.id, d.id))
          .returning(),
      );
      await productAudit(tx, ctx, productId, "model.imported", { draft: d.number, changes: commands.length });
      return view(tx, next);
    });
  },

  async undo(db: Db, ctx: ServiceContext, productId: string): Promise<DraftView> {
    assertCan(ctx, "model:edit");
    return tenant(db, ctx, async (tx) => {
      const d = await draftOf(tx, productId);
      const log = await commandsOf(tx, d.id);
      const lastCmd = log.at(-1);
      if (!lastCmd) throw new ServiceError("conflict", "nothing to undo");
      await tx.delete(modelDraftCommands).where(eq(modelDraftCommands.id, lastCmd.id));
      const r = replay(
        doc(d.baseDocument),
        log.slice(0, -1).map((c) => c.command),
      );
      if (!r.ok) throw new ServiceError("conflict", `command log no longer replays: ${r.message}`);
      // Undoing the pack's last command undoes the update: the draft no longer moves the product's source.
      const packLeft = log.slice(0, -1).some((c) => c.channel === "pack");
      const next = one(
        await tx
          .update(modelDrafts)
          .set({
            document: r.document,
            redo: [...d.redo, { command: lastCmd.command, channel: lastCmd.channel, authorId: lastCmd.authorId }],
            ...backToEditing(ctx),
            ...(packLeft ? {} : { packUpdate: null }),
          })
          .where(eq(modelDrafts.id, d.id))
          .returning(),
      );
      await productAudit(tx, ctx, productId, "model.undo", { draft: d.number, command: lastCmd.command });
      return view(tx, next);
    });
  },

  /**
   * Redo (F1.8.4): puts back the last command undo took off, as its author wrote it and from the same channel.
   * The engine re-applies it on the draft as it is now, so a redo is checked like any change.
   */
  async redo(db: Db, ctx: ServiceContext, productId: string): Promise<DraftView> {
    assertCan(ctx, "model:edit");
    return tenant(db, ctx, async (tx) => {
      const d = await draftOf(tx, productId);
      const top = d.redo.at(-1);
      if (!top) throw new ServiceError("conflict", "nothing to redo");
      const r = applyCommand(doc(d.document), top.command);
      if (!r.ok) throw new ServiceError("conflict", `the change no longer applies: ${r.message}`, { code: r.code });
      const [{ last } = { last: null }] = await tx
        .select({ last: max(modelDraftCommands.seq) })
        .from(modelDraftCommands)
        .where(eq(modelDraftCommands.draftId, d.id));
      await tx.insert(modelDraftCommands).values({
        organizationId: ctx.organizationId,
        draftId: d.id,
        seq: (last ?? 0) + 1,
        command: top.command as object,
        authorId: top.authorId,
        channel: top.channel,
      });
      const next = one(
        await tx
          .update(modelDrafts)
          .set({ document: r.document, redo: d.redo.slice(0, -1), ...backToEditing(ctx) })
          .where(eq(modelDrafts.id, d.id))
          .returning(),
      );
      await productAudit(tx, ctx, productId, "model.redo", { draft: d.number, command: top.command });
      return view(tx, next);
    });
  },

  async history(db: Db, ctx: ServiceContext, productId: string) {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => commandsOf(tx, (await draftToRead(tx, productId)).id));
  },

  async requestReview(db: Db, ctx: ServiceContext, productId: string): Promise<DraftView> {
    assertCan(ctx, "model:edit");
    return tenant(db, ctx, async (tx) => {
      const d = await draftOf(tx, productId);
      if (d.status !== "editing") throw new ServiceError("conflict", `draft is ${d.status}`);
      const verdict = checkDraft(doc(d.document));
      if (!verdict.publishable)
        throw new ServiceError("invalid", "the engine reports errors", { diagnostics: verdict.diagnostics });
      const failing = (
        await runAndKeep(tx, ctx, productId, doc(d.document), { target: "draft", number: d.number, reason: "review" })
      ).filter((t) => !t.result.passed);
      if (failing.length) throw new ServiceError("invalid", `${failing.length} test case(s) fail`, { failing });
      const next = one(
        await tx
          .update(modelDrafts)
          .set({ status: "in_review", reviewRequestedBy: ctx.userId, approvedBy: null, updatedAt: new Date() })
          .where(eq(modelDrafts.id, d.id))
          .returning(),
      );
      await productAudit(tx, ctx, productId, "model.review_requested", { draft: d.number });
      await notify(tx, ctx.organizationId, {
        kind: "review_requested",
        details: await reviewSubject(tx, productId, d.number),
        once: `${d.id}:${next.updatedAt.getTime()}`,
        to: mayAll("model:approve"),
        except: ctx.userId,
      });
      tellByEmail(ctx.organizationId, { kind: "review_requested", draftId: d.id });
      return view(tx, next);
    });
  },

  /**
   * Four eyes: whoever asked for the review cannot approve it. Except where nobody else could: the one owner or admin
   * of the workspace approves their own review when they say so (`own`), and the history records it. A second person
   * who can approve brings the rule back.
   */
  async approve(db: Db, ctx: ServiceContext, productId: string, opts: { own?: boolean } = {}): Promise<DraftView> {
    assertCan(ctx, "model:approve");
    return tenant(db, ctx, async (tx) => {
      const d = await draftOf(tx, productId);
      if (d.status !== "in_review") throw new ServiceError("conflict", `draft is ${d.status}`);
      const own = d.reviewRequestedBy === ctx.userId;
      if (own && !(opts.own && (await approvers(tx, d.organizationId)) <= 1))
        throw new ServiceError("forbidden", "the person who asked for the review cannot approve it");
      const next = one(
        await tx
          .update(modelDrafts)
          .set({ status: "approved", approvedBy: ctx.userId, updatedAt: new Date() })
          .where(eq(modelDrafts.id, d.id))
          .returning(),
      );
      await productAudit(
        tx,
        ctx,
        productId,
        "model.approved",
        own ? { draft: d.number, own: true } : { draft: d.number },
      );
      return view(tx, next);
    });
  },

  /** Sends a draft in review back to editing, without changes. */
  async reject(db: Db, ctx: ServiceContext, productId: string): Promise<DraftView> {
    assertCan(ctx, "model:approve");
    return tenant(db, ctx, async (tx) => {
      const d = await draftOf(tx, productId);
      if (d.status === "editing") throw new ServiceError("conflict", "draft is not in review");
      const next = one(
        await tx
          .update(modelDrafts)
          .set({ status: "editing", approvedBy: null, updatedAt: new Date() })
          .where(eq(modelDrafts.id, d.id))
          .returning(),
      );
      await productAudit(tx, ctx, productId, "model.rejected", { draft: d.number });
      return view(tx, next);
    });
  },

  /**
   * Publishes the approved draft as the next immutable version, then restarts the draft from it.
   * The engine checks the document again: approval is not a substitute for validation.
   */
  async publish(db: Db, ctx: ServiceContext, productId: string, note?: string) {
    assertCan(ctx, "model:publish");
    return tenant(db, ctx, async (tx) => {
      const d = await draftOf(tx, productId);
      if (d.status !== "approved" || !d.approvedBy) throw new ServiceError("conflict", "draft is not approved");
      const document = doc(d.document);
      const verdict = checkDraft(document);
      if (!verdict.publishable)
        throw new ServiceError("invalid", "the engine reports errors", { diagnostics: verdict.diagnostics });
      // Test cases saved after the approval still guard the publication (board D27, state Er).
      const [{ last } = { last: null }] = await tx
        .select({ last: max(modelVersions.number) })
        .from(modelVersions)
        .where(eq(modelVersions.productId, productId));
      const number = (last ?? 0) + 1;
      const failing = (
        await runAndKeep(tx, ctx, productId, document, { target: "version", number, reason: "publish" })
      ).filter((t) => !t.result.passed);
      if (failing.length) throw new ServiceError("invalid", `${failing.length} test case(s) fail`, { failing });
      const stamped: DraftDocument = { ...document, model: { ...document.model, version: number } };
      const version = one(
        await tx
          .insert(modelVersions)
          .values({
            organizationId: ctx.organizationId,
            productId,
            number,
            document: stamped,
            documentSha256: sha256(stamped),
            note: note ?? null,
            approvedBy: d.approvedBy,
            publishedBy: ctx.userId,
          })
          .returning(),
      );
      // A draft that carried a pack update moves the product to that pack version (D46).
      if (d.packUpdate) await tx.update(products).set({ sourcePack: d.packUpdate }).where(eq(products.id, productId));
      await tx.delete(modelDraftCommands).where(eq(modelDraftCommands.draftId, d.id));
      await tx
        .update(modelDrafts)
        .set({
          packUpdate: null,
          number: await nextDraftNumber(tx),
          baseVersionId: version.id,
          baseDocument: stamped,
          document: stamped,
          status: "editing",
          reviewRequestedBy: null,
          approvedBy: null,
          updatedBy: ctx.userId,
          updatedAt: new Date(),
        })
        .where(eq(modelDrafts.id, d.id));
      await productAudit(tx, ctx, productId, "model.published", {
        draft: d.number,
        version: number,
        sha256: version.documentSha256,
        ...(note ? { note } : {}),
      });
      const [p] = await tx
        .select({ id: products.id, key: products.key, name: products.name })
        .from(products)
        .where(eq(products.id, productId));
      await emitEvent(tx, ctx.organizationId, "model.published", {
        product: p,
        model_version: { id: version.id, number, document_sha256: version.documentSha256, note: version.note },
        published_at: version.publishedAt.toISOString(),
      });
      // Board M6: who asked for the review hears that it is out, unless they published it themselves.
      if (d.reviewRequestedBy && d.reviewRequestedBy !== ctx.userId)
        tellByEmail(ctx.organizationId, {
          kind: "model_published",
          versionId: version.id,
          requestedBy: d.reviewRequestedBy,
        });
      return version;
    });
  },

  async listVersions(db: Db, ctx: ServiceContext, productId: string) {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, (tx) =>
      tx
        .select({
          id: modelVersions.id,
          number: modelVersions.number,
          note: modelVersions.note,
          documentSha256: modelVersions.documentSha256,
          approvedBy: modelVersions.approvedBy,
          publishedBy: modelVersions.publishedBy,
          publishedAt: modelVersions.publishedAt,
        })
        .from(modelVersions)
        .where(eq(modelVersions.productId, productId))
        .orderBy(desc(modelVersions.number)),
    );
  },

  /**
   * Wireframe D11: the draft under way and every published version, newest first, each with its hash, who approved it,
   * when it was published and how many configurations were saved on it.
   */
  async versionHistory(db: Db, ctx: ServiceContext, productId: string): Promise<VersionHistory> {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => {
      const d = await draftToRead(tx, productId);
      const [versions, people, saved, deprecations] = await Promise.all([
        tx
          .select()
          .from(modelVersions)
          .where(eq(modelVersions.productId, productId))
          .orderBy(desc(modelVersions.number)),
        tx
          .select({ id: schema.user.id, name: personLabel })
          .from(schema.member)
          .innerJoin(schema.user, eq(schema.member.userId, schema.user.id))
          .where(eq(schema.member.organizationId, ctx.organizationId)),
        tx
          .select({ version: schema.configurations.modelVersionId, n: sql<number>`count(*)::int` })
          .from(schema.configurations)
          .where(eq(schema.configurations.productId, productId))
          .groupBy(schema.configurations.modelVersionId),
        tx.select().from(modelVersionDeprecations),
      ]);
      const name = (id: string | null) => (id ? (people.find((u) => u.id === id)?.name ?? null) : null);
      const deprecatedOf = (id: string) => {
        const x = deprecations.find((r) => r.versionId === id);
        const by = x && versions.find((v) => v.id === x.replacedBy);
        return x && by ? { from: x.fromDate, replacedBy: by.number } : null;
      };
      const changes = await tx.$count(modelDraftCommands, eq(modelDraftCommands.draftId, d.id));
      const untouched = (await unchangedFrom(tx, d, changes)) !== null;
      return {
        draft: untouched
          ? null
          : {
              number: d.number,
              status: d.status,
              sha: sha256(d.document).slice(0, 7),
              approvedBy: name(d.approvedBy),
            },
        versions: versions.map((v) => ({
          id: v.id,
          number: v.number,
          sha: v.documentSha256.slice(0, 7),
          approvedBy: name(v.approvedBy),
          publishedAt: v.publishedAt,
          note: v.note,
          configurations: saved.find((x) => x.version === v.id)?.n ?? 0,
          deprecated: deprecatedOf(v.id),
        })),
      };
    });
  },

  /**
   * Wireframe D28: from `from` on, new configurations may no longer use the version; the ones saved on it keep
   * working, and it stays immutable (the deprecation is a row of its own). Once only: a deprecation is not undone.
   */
  async deprecateVersion(db: Db, ctx: ServiceContext, p: DeprecateVersionInput) {
    assertCan(ctx, "model:publish");
    if (!DAY.test(p.from) || Number.isNaN(Date.parse(p.from))) throw new ServiceError("invalid", "from is not a day");
    if (p.versionId === p.replacedBy) throw new ServiceError("invalid", "a version cannot replace itself");
    return tenant(db, ctx, async (tx) => {
      const [v] = await tx.select().from(modelVersions).where(eq(modelVersions.id, p.versionId));
      const [by] = await tx.select().from(modelVersions).where(eq(modelVersions.id, p.replacedBy));
      if (!v || !by) throw new ServiceError("not_found", "version not found");
      if (v.productId !== by.productId) throw new ServiceError("invalid", "versions belong to different products");
      const taken = await tx
        .select({ versionId: modelVersionDeprecations.versionId })
        .from(modelVersionDeprecations)
        .where(sql`${modelVersionDeprecations.versionId} in (${v.id}, ${by.id})`);
      if (taken.some((x) => x.versionId === v.id)) throw new ServiceError("conflict", "version already deprecated");
      if (taken.length) throw new ServiceError("invalid", "the replacing version is deprecated");
      const row = one(
        await tx
          .insert(modelVersionDeprecations)
          .values({
            organizationId: ctx.organizationId,
            versionId: v.id,
            fromDate: p.from,
            replacedBy: by.id,
            notify: p.notify,
            createdBy: ctx.userId,
          })
          .returning(),
      );
      await productAudit(tx, ctx, v.productId, "model.deprecated", {
        version: v.number,
        from: p.from,
        replacedBy: by.number,
      });
      return row;
    });
  },

  async getVersion(db: Db, ctx: ServiceContext, versionId: string) {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => {
      const [v] = await tx.select().from(modelVersions).where(eq(modelVersions.id, versionId));
      if (!v) throw new ServiceError("not_found", "version not found");
      return { ...v, document: doc(v.document) };
    });
  },

  /**
   * What changed between two published versions of a product (F1.7.2). Without `fromVersionId`,
   * against the version before `toVersionId`; the first version is compared with an empty model.
   */
  async compareVersions(
    db: Db,
    ctx: ServiceContext,
    toVersionId: string,
    fromVersionId?: string,
  ): Promise<{ from: { id: string; number: number } | null; to: { id: string; number: number }; diff: VersionDiff }> {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => {
      const [to] = await tx.select().from(modelVersions).where(eq(modelVersions.id, toVersionId));
      if (!to) throw new ServiceError("not_found", "version not found");
      const [from] = fromVersionId
        ? await tx.select().from(modelVersions).where(eq(modelVersions.id, fromVersionId))
        : await tx
            .select()
            .from(modelVersions)
            .where(and(eq(modelVersions.productId, to.productId), eq(modelVersions.number, to.number - 1)));
      if (fromVersionId && !from) throw new ServiceError("not_found", "version not found");
      if (from && from.productId !== to.productId)
        throw new ServiceError("invalid", "versions belong to different products");
      const after = doc(to.document);
      const before = from ? doc(from.document) : emptyDraft(after.model.id, after.model.label);
      return {
        from: from ? { id: from.id, number: from.number } : null,
        to: { id: to.id, number: to.number },
        diff: diffVersions(before, after),
      };
    });
  },

  /**
   * Wireframe D40: who last changed each element between a version and a later one (or the draft), and the test cases
   * whose outcome the later one changes. The draft's authors are in its command log; a published version's, whose log
   * went with the publication, in the audit trail, undone changes left out.
   */
  async changeFacts(
    db: Db,
    ctx: ServiceContext,
    productId: string,
    range: { fromVersionId: string | null; toVersionId: string | null },
  ): Promise<ChangeFacts> {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => {
      const d = await draftToRead(tx, productId);
      const versions = await tx.select().from(modelVersions).where(eq(modelVersions.productId, productId));
      const pick = (id: string | null) => {
        const v = id === null ? null : versions.find((x) => x.id === id);
        if (v === undefined) throw new ServiceError("not_found", "version not found");
        return v;
      };
      const from = pick(range.fromVersionId);
      const to = pick(range.toVersionId);
      const people = await tx
        .select({ id: schema.user.id, name: personLabel })
        .from(schema.member)
        .innerJoin(schema.user, eq(schema.member.userId, schema.user.id))
        .where(eq(schema.member.organizationId, ctx.organizationId));

      type Entry = { command: unknown; authorId: string; channel: ChangeAuthor["channel"]; at: Date; draft?: number };
      let standing: Entry[] = [];
      const undone: Entry[] = [];
      /** The latest entry holding this very command: a pack update's own commands are not in the trail. */
      const take = (list: Entry[], command: unknown) => {
        const i = list.findLastIndex((x) => JSON.stringify(x.command) === JSON.stringify(command));
        return i < 0 ? undefined : list.splice(i, 1)[0];
      };
      // What was published after `from`, up to `to`; the draft's own changes come after every publication.
      const trail = await tx
        .select()
        .from(auditLog)
        .where(
          and(
            eq(auditLog.subjectId, productId),
            inArray(auditLog.action, ["model.change", "model.undo", "model.redo", "model.discarded"]),
            from ? gt(auditLog.at, from.publishedAt) : undefined,
            to ? lte(auditLog.at, to.publishedAt) : undefined,
          ),
        )
        .orderBy(asc(auditLog.at), asc(auditLog.id));
      for (const e of trail) {
        const { command, draft } = e.details as { command?: unknown; draft?: number };
        if (!to && draft === d.number) continue;
        const entry = { command, authorId: e.actorId, channel: e.channel as Entry["channel"], at: e.at, draft };
        if (e.action === "model.discarded") standing = standing.filter((x) => x.draft !== draft);
        else if (e.action === "model.undo") {
          const last = take(standing, command);
          if (last) undone.push(last);
        } else standing.push(e.action === "model.redo" ? (take(undone, command) ?? entry) : entry);
      }
      if (!to)
        for (const c of await commandsOf(tx, d.id))
          standing.push({ command: c.command, authorId: c.authorId, channel: c.channel, at: c.createdAt });
      const authors: ChangeFacts["authors"] = {};
      for (const e of standing) {
        const key = keyOfCommand(e.command);
        if (key)
          authors[key] = { by: people.find((u) => u.id === e.authorId)?.name ?? null, channel: e.channel, at: e.at };
      }

      const after = doc(to ? to.document : d.document);
      const was = from ? await runAll(tx, productId, doc(from.document)) : [];
      const is = from ? await runAll(tx, productId, after) : [];
      return {
        note: to?.note ?? null,
        authors,
        tests: is.flatMap((t) => {
          const before = was.find((x) => x.id === t.id);
          return before && before.result.passed !== t.result.passed
            ? [{ id: t.id, name: t.name, passed: t.result.passed }]
            : [];
        }),
      };
    });
  },

  /**
   * Wireframe D38: the draft's Rules that no test case and no configuration saved in the last 90 days sets off, with
   * how many of each were tried. A draft the engine refuses has nothing to try.
   */
  async ruleActivity(db: Db, ctx: ServiceContext, productId: string): Promise<RuleActivity> {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => {
      const [d] = await tx.select().from(modelDrafts).where(eq(modelDrafts.productId, productId));
      if (!d) throw new ServiceError("not_found", "draft not found");
      const { model } = doc(d.document);
      if (model.rules.length === 0 || !checkDraft(doc(d.document)).publishable)
        return { tests: 0, configurations: 0, never: [] };
      const tests = await tx
        .select({ selections: modelTestCases.selections })
        .from(modelTestCases)
        .where(eq(modelTestCases.productId, productId));
      const saved = await tx
        .select({ selections: configurations.selections })
        .from(configurations)
        .where(
          and(
            eq(configurations.productId, productId),
            gt(configurations.updatedAt, new Date(Date.now() - ACTIVITY_DAYS * 86_400_000)),
          ),
        )
        .orderBy(desc(configurations.updatedAt))
        .limit(ACTIVITY_LIMIT);
      // Many are the same choices again: each is tried once.
      const distinct = new Map([...tests, ...saved].map((x) => [JSON.stringify(x.selections), x.selections]));
      return {
        tests: tests.length,
        configurations: saved.length,
        never: neverFired(compile(model), [...distinct.values()] as Selections[]),
      };
    });
  },

  /** The catalogue sales configure from: every product with at least one published version, at its latest. */
  async listPublished(db: Db, ctx: ServiceContext) {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => {
      const rows = await tx
        .select({
          productId: products.id,
          key: products.key,
          name: products.name,
          configuratorId: products.configuratorId,
          versionId: modelVersions.id,
          number: modelVersions.number,
          publishedAt: modelVersions.publishedAt,
        })
        .from(modelVersions)
        .innerJoin(products, eq(products.id, modelVersions.productId))
        .where(productInUse)
        .orderBy(asc(products.name), desc(modelVersions.number));
      const latest = new Map<string, (typeof rows)[number]>();
      for (const r of rows) if (!latest.has(r.productId)) latest.set(r.productId, r);
      return [...latest.values()];
    });
  },

  /** The latest published version of a product, with its document. */
  async getLatestVersion(db: Db, ctx: ServiceContext, productId: string) {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => {
      const [v] = await tx
        .select()
        .from(modelVersions)
        .where(eq(modelVersions.productId, productId))
        .orderBy(desc(modelVersions.number))
        .limit(1);
      if (!v) throw new ServiceError("not_found", "no published version");
      const [p] = await tx
        .select({ name: products.name, key: products.key })
        .from(products)
        .where(eq(products.id, productId));
      return {
        id: v.id,
        number: v.number,
        sha: v.documentSha256,
        productName: p?.name ?? "",
        productKey: p?.key ?? "",
        document: doc(v.document),
      };
    });
  },

  // Test Studio -------------------------------------------------------------------------------

  async listTestCases(db: Db, ctx: ServiceContext, productId: string) {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, (tx) =>
      tx.select().from(modelTestCases).where(eq(modelTestCases.productId, productId)).orderBy(asc(modelTestCases.name)),
    );
  },

  async saveTestCase(db: Db, ctx: ServiceContext, productId: string, input: unknown, testCaseId?: string) {
    assertCan(ctx, "model:edit");
    const parsed = TestCaseSchema.safeParse(input);
    if (!parsed.success) throw new ServiceError("invalid", parsed.error.message);
    const tc = parsed.data;
    return tenant(db, ctx, async (tx) => {
      const values = { name: tc.name, selections: tc.selections, expectation: tc.expectation, updatedBy: ctx.userId };
      if (testCaseId) {
        const row = one(
          await tx
            .update(modelTestCases)
            .set({ ...values, updatedAt: new Date() })
            .where(and(eq(modelTestCases.id, testCaseId), eq(modelTestCases.productId, productId)))
            .returning(),
        );
        await productAudit(tx, ctx, productId, "test.saved", { test: tc.name });
        return row;
      }
      const row = one(
        await tx
          .insert(modelTestCases)
          .values({ ...values, organizationId: ctx.organizationId, productId })
          .returning(),
      );
      await productAudit(tx, ctx, productId, "test.saved", { test: tc.name });
      return row;
    });
  },

  async deleteTestCase(db: Db, ctx: ServiceContext, productId: string, testCaseId: string) {
    assertCan(ctx, "model:edit");
    return tenant(db, ctx, async (tx) => {
      const r = await tx
        .delete(modelTestCases)
        .where(and(eq(modelTestCases.id, testCaseId), eq(modelTestCases.productId, productId)))
        .returning({ id: modelTestCases.id, name: modelTestCases.name });
      const [gone] = r;
      if (!gone) throw new ServiceError("not_found", "test case not found");
      await productAudit(tx, ctx, productId, "test.deleted", { test: gone.name });
    });
  },

  /** Runs every test case against the current draft. */
  /**
   * Board E4: any selection on the draft, and what the engine decides, step by step. Reads only; the time it took is
   * the one figure that varies between runs.
   */
  async simulate(db: Db, ctx: ServiceContext, productId: string, input: unknown): Promise<DraftSimulation> {
    assertCan(ctx, "model:read");
    const parsed = SelectionsSchema.safeParse(input ?? {});
    if (!parsed.success) throw new ServiceError("invalid", "selections must map attribute ids to values");
    return tenant(db, ctx, async (tx) => {
      const d = await draftToRead(tx, productId);
      const document = doc(d.document);
      if (!checkDraft(document).publishable)
        throw new ServiceError("invalid", "the draft has errors: the engine cannot run it");
      const known = new Set(document.model.attributes.map((a) => a.id));
      const selections = Object.fromEntries(Object.entries(parsed.data).filter(([k]) => known.has(k))) as Selections;
      const start = performance.now();
      const simulation = simulate(document, selections, new Date().toISOString().slice(0, 10));
      const ms = Math.max(1, Math.round(performance.now() - start));
      return { draft: d.number, selections, simulation, ms };
    });
  },

  async runTests(db: Db, ctx: ServiceContext, productId: string) {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, async (tx) => {
      const d = await draftToRead(tx, productId);
      return runAndKeep(tx, ctx, productId, doc(d.document), { target: "draft", number: d.number, reason: "manual" });
    });
  },

  /** Board E6: every run of the product's tests kept so far, newest first. */
  async listTestRuns(db: Db, ctx: ServiceContext, productId: string, limit = 100): Promise<TestRunRow[]> {
    assertCan(ctx, "model:read");
    return tenant(db, ctx, (tx) =>
      tx
        .select({
          number: modelTestRuns.number,
          startedAt: modelTestRuns.startedAt,
          target: modelTestRuns.target,
          targetNumber: modelTestRuns.targetNumber,
          passed: modelTestRuns.passed,
          total: modelTestRuns.total,
          durationMs: modelTestRuns.durationMs,
          reason: modelTestRuns.reason,
          channel: modelTestRuns.channel,
          startedByName: personLabel,
        })
        .from(modelTestRuns)
        .leftJoin(schema.user, eq(schema.user.id, modelTestRuns.startedBy))
        .where(eq(modelTestRuns.productId, productId))
        .orderBy(desc(modelTestRuns.number))
        .limit(limit),
    );
  },
};

function backToEditing(ctx: ServiceContext) {
  return {
    status: "editing" as const,
    approvedBy: null,
    reviewRequestedBy: null,
    updatedBy: ctx.userId,
    updatedAt: new Date(),
  };
}

function commandsOf(tx: Tx, draftId: string) {
  return tx
    .select()
    .from(modelDraftCommands)
    .where(eq(modelDraftCommands.draftId, draftId))
    .orderBy(asc(modelDraftCommands.seq));
}

/** The next draft number of the workspace (Draft #N, like pull requests): serialized per organization. */
/** The id of what a command touches, for rules and constraints named by their code (R-07). */
function targetOf(command: unknown): string {
  const c = command as Record<string, unknown>;
  const inner = (c.rule ?? c.constraint) as { id?: string } | undefined;
  return inner?.id ?? (typeof c.id === "string" ? c.id : "");
}

/** The element a command changes, as `diffVersions` keys it; null when it is about the whole product. */
function keyOfCommand(command: unknown): string | null {
  const c = command as Record<string, unknown>;
  const [kind = "", verb] = String(c.type).split(".");
  if (kind === "visual" || kind === "drawing") return kind;
  if (kind === "option") return `attribute:${String(c.attribute)}`;
  const inner = verb === "remove" ? c.id : (c[kind === "priceRule" ? "rule" : kind] as { id?: string } | undefined)?.id;
  if (typeof inner !== "string") return null;
  return kind === "priceRule" ? `priceRule:${String(c.priceList)}/${inner}` : `${kind}:${inner}`;
}

/**
 * What a command is about, for the activity feed: the label of the thing it touches, or its id. What a command names by
 * id alone, as a removal does, takes its label from the first of `documents` that still has it. Empty for what has no
 * name of its own: a price list, the drawing, the order of the elements.
 */
function subjectOf(command: unknown, documents: DraftDocument[]): string {
  const c = command as Record<string, unknown>;
  if (typeof c.label === "string") return c.label;
  const [kind = ""] = String(c.type).split(".");
  if (kind === "priceList" || kind === "visual" || kind === "model") return "";
  type Named = { id: string; label?: string; message?: LocalizedText };
  const labelOf = (o: Named) => o.label ?? textIn(o.message) ?? o.id;
  const inner = c[kind === "priceRule" ? "rule" : kind];
  if (inner && typeof inner === "object") return labelOf(inner as Named);
  if (typeof c.id !== "string") return "";
  for (const { model, priceLists } of documents) {
    const named: Named[] =
      kind === "module"
        ? model.modules
        : kind === "attribute"
          ? model.attributes
          : kind === "rule"
            ? model.rules
            : kind === "constraint"
              ? model.constraints
              : kind === "formula"
                ? model.formulas
                : kind === "option"
                  ? model.attributes.flatMap((a) => (a.id === c.attribute && "options" in a ? (a.options ?? []) : []))
                  : kind === "priceRule"
                    ? priceLists.flatMap((l) => (l.id === c.priceList ? l.rules : []))
                    : [];
    const found = named.find((x) => x.id === c.id);
    if (found) return labelOf(found);
  }
  return c.id;
}

async function nextDraftNumber(tx: Tx): Promise<number> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('drafts:' || current_setting('app.organization', true)))`);
  const [{ last } = { last: 0 }] = await tx.select({ last: max(modelDrafts.number) }).from(modelDrafts);
  return (last ?? 0) + 1;
}

/** The version a draft still says the same as: its row waits there from the publication on, for the first change. */
async function unchangedFrom(tx: Tx, d: typeof modelDrafts.$inferSelect, commands: number): Promise<number | null> {
  if (commands > 0 || d.status !== "editing" || !d.baseVersionId) return null;
  const [v] = await tx
    .select({ number: modelVersions.number })
    .from(modelVersions)
    .where(eq(modelVersions.id, d.baseVersionId));
  return v?.number ?? null;
}

async function view(tx: Tx, d: typeof modelDrafts.$inferSelect): Promise<DraftView> {
  const document = doc(d.document);
  const verdict = checkDraft(document);
  const log = await tx
    .select({ id: modelDraftCommands.id, channel: modelDraftCommands.channel })
    .from(modelDraftCommands)
    .where(eq(modelDraftCommands.draftId, d.id));
  return {
    id: d.id,
    productId: d.productId,
    number: d.number,
    status: d.status,
    baseVersionId: d.baseVersionId,
    unchangedFrom: await unchangedFrom(tx, d, log.length),
    document,
    commandCount: log.length,
    eveCount: log.filter((c) => c.channel === "eve").length,
    redoCount: d.redo.length,
    publishable: verdict.publishable,
    diagnostics: verdict.diagnostics,
    reviewRequestedBy: d.reviewRequestedBy,
    approvedBy: d.approvedBy,
    approvedByName: d.approvedBy ? await personName(tx, d.approvedBy) : null,
    sha: sha256(d.document).slice(0, 7),
    soleApprover: (await approvers(tx, d.organizationId)) <= 1,
  };
}

/**
 * How many people of the workspace can approve a draft: its owners and admins, not banned. A script's own ids
 * (the demo seed's) are no members, so they do not count.
 */
async function approvers(tx: Tx, organizationId: string): Promise<number> {
  const [row] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.member)
    .innerJoin(schema.user, eq(schema.member.userId, schema.user.id))
    .where(
      and(
        eq(schema.member.organizationId, organizationId),
        sql`${schema.member.role} ~ '(^|,)\\s*(owner|admin)\\s*(,|$)'`,
        sql`coalesce(${schema.user.banned}, false) = false`,
      ),
    );
  return row?.n ?? 0;
}

async function personName(tx: Tx, userId: string): Promise<string | null> {
  const [row] = await tx
    .select({ name: personLabel })
    .from(schema.member)
    .innerJoin(schema.user, eq(schema.member.userId, schema.user.id))
    .where(eq(schema.member.userId, userId));
  return row?.name ?? null;
}

/** One outcome of the engine on a saved configuration, to tell whether a change makes it come out differently. */
function outcome(cm: ReturnType<typeof compile> | null, selections: Selections) {
  if (!cm) return { status: "invalid", key: "refused" };
  const e = evaluate(cm, selections);
  const reasons = (xs: { id: string; kind: string }[]) => xs.map((x) => `${x.kind}:${x.id}`).sort();
  return { status: e.status, key: JSON.stringify([e.status, reasons(e.violations), reasons(e.warnings)]) };
}

const compiled = (document: DraftDocument) => (checkDraft(document).publishable ? compile(document.model) : null);

/** F4.12.2: what a change from `before` to `after` does to the product, its test cases and its saved configurations. */
async function effectOf(
  tx: Tx,
  productId: string,
  before: DraftDocument,
  after: DraftDocument,
): Promise<CommandEffect> {
  const diff = diffVersions(before, after);
  const changes: CommandEffect["changes"] = [
    ...(diff.label ? [{ change: "modified" as const, kind: "product", id: after.model.id, fields: ["label"] }] : []),
    ...diff.changes.map(({ change, kind, id, fields }) => ({ change, kind, id, ...(fields ? { fields } : {}) })),
  ];
  const was = await runAll(tx, productId, before);
  const is = await runAll(tx, productId, after);
  const saved = await tx
    .select({ selections: configurations.selections })
    .from(configurations)
    .where(
      and(
        eq(configurations.productId, productId),
        gt(configurations.updatedAt, new Date(Date.now() - ACTIVITY_DAYS * 86_400_000)),
      ),
    )
    .orderBy(desc(configurations.updatedAt))
    .limit(ACTIVITY_LIMIT);
  const a = compiled(before);
  const b = compiled(after);
  let touched = 0;
  let invalid = 0;
  let warned = 0;
  if (b)
    for (const { selections } of saved) {
      const x = outcome(a, selections as Selections);
      const y = outcome(b, selections as Selections);
      if (x.key === y.key) continue;
      touched++;
      if (y.status === "invalid") invalid++;
      else if (y.status === "validWithWarnings") warned++;
    }
  return {
    changes,
    tests: {
      total: is.length,
      passed: is.filter((t) => t.result.passed).length,
      failing: is
        .filter((t) => !t.result.passed && was.find((w) => w.id === t.id)?.result.passed !== false)
        .map(({ id, name }) => ({ id, name })),
    },
    configurations: { checked: saved.length, tried: b !== null, touched, invalid, warned },
  };
}

/** Every saved test of a product, run on a document as it is now. */
export async function runAll(tx: Tx, productId: string, document: DraftDocument) {
  const today = new Date().toISOString().slice(0, 10);
  const cases = await tx.select().from(modelTestCases).where(eq(modelTestCases.productId, productId));
  return cases.map((c): { id: string; name: string; result: TestResult } => ({
    id: c.id,
    name: c.name,
    result: runTestCase(
      document,
      { name: c.name, selections: c.selections, expectation: c.expectation } as TestCase,
      today,
    ),
  }));
}

/** Board D33: a model file in short («schema v1 · 26 regole · 5 Module»). */
export interface ModelFile {
  schema: number;
  rules: number;
  modules: number;
}

/** A model file: a draft's document as it is exported. An older schema is migrated; anything else is refused. */
function modelFileOf(file: unknown): DraftDocument {
  let raw = file;
  if (raw && typeof raw === "object" && "model" in raw)
    try {
      raw = { ...raw, model: migrateModel(raw.model).model };
    } catch (e) {
      if (e instanceof SchemaVersionError) throw new ServiceError("invalid", e.message, { schema: e.found });
      throw e;
    }
  const r = DraftDocumentSchema.safeParse(raw);
  if (r.success) return r.data;
  throw new ServiceError("invalid", "not a model file", {
    issues: r.error.issues.slice(0, 5).map((i) => ({
      path: i.path.map((x) => (typeof x === "symbol" ? String(x) : x)),
      expected: i.code === "invalid_type" ? i.expected : null,
      message: i.message,
    })),
  });
}

/** Board E6: one run of a product's tests, on which model, how it went and who asked for it. */
export interface TestRunRow {
  number: number;
  startedAt: Date;
  target: "draft" | "version";
  targetNumber: number;
  passed: number;
  total: number;
  durationMs: number;
  reason: "manual" | "review" | "publish";
  channel: string;
  startedByName: string | null;
}

/**
 * `runAll`, and the run kept in the product's history (board E6) with the hash of the document it ran on. A run with no
 * tests says nothing and is not kept; nor is one asked by who may only look. A run that stops a review or a publication
 * goes with the change it stopped.
 */
async function runAndKeep(
  tx: Tx,
  ctx: ServiceContext,
  productId: string,
  document: DraftDocument,
  of: { target: "draft" | "version"; number: number; reason: TestRunRow["reason"] },
) {
  const start = performance.now();
  const results = await runAll(tx, productId, document);
  const durationMs = Math.max(1, Math.round(performance.now() - start));
  if (!results.length || ctx.readOnly) return results;
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`test-runs:${productId}`}))`);
  const [{ last } = { last: 0 }] = await tx
    .select({ last: max(modelTestRuns.number) })
    .from(modelTestRuns)
    .where(eq(modelTestRuns.productId, productId));
  await tx.insert(modelTestRuns).values({
    organizationId: ctx.organizationId,
    productId,
    number: (last ?? 0) + 1,
    target: of.target,
    targetNumber: of.number,
    documentSha256: sha256(document),
    passed: results.filter((r) => r.result.passed).length,
    total: results.length,
    durationMs,
    results: results.map((r) => ({ id: r.id, name: r.name, passed: r.result.passed })),
    reason: of.reason,
    channel: ctx.channel,
    startedBy: ctx.userId,
  });
  return results;
}

/** Hash of the canonical document (keys sorted), so the same content always hashes the same. */
export function sha256(x: unknown): string {
  const canon = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(canon)
      : v && typeof v === "object"
        ? Object.fromEntries(
            Object.keys(v)
              .sort()
              .map((k) => [k, canon((v as Record<string, unknown>)[k])]),
          )
        : v;
  return createHash("sha256")
    .update(JSON.stringify(canon(x)))
    .digest("hex");
}
