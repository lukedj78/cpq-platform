/**
 * Industry packs loaded as data (ADR 0017, boards P6, P9, P27-P30). Operators upload a pack from
 * the platform console; validatePack decides whether it may be published; tenants start products
 * from published versions only. The engine never imports a pack: it reads it as a document.
 *
 * Two guarantees hold below this file too (migrations/0014_industry_packs.sql): a version whose
 * report has an error cannot leave draft, and a published version never changes.
 */
import { createHash } from "node:crypto";
import { type Db, schema, withTenant } from "@cpq-platform/db";
import {
  type DraftDocument,
  PACK_MANIFEST,
  type PackReport,
  type ValidatedProduct,
  validatePack,
} from "@cpq-platform/engine";
import { builtInPackAt, builtInPacks } from "@cpq-platform/engine/packs";
import { and, count, desc, eq, inArray, sql } from "drizzle-orm";
import { ServiceError } from "./context.ts";
import { personLabel } from "./people.ts";
import { assertPlatform, type PlatformContext } from "./platform.ts";
import { platformAuditService } from "./platform-audit.ts";

const { industryPacks, industryPackVersions, industryPackAccess, industryPackTenants, organizationPacks } = schema;

/** Which engine checked a version. Vercel gives the commit; locally it is "dev". */
const engineVersion = () => process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? "dev";
const today = () => new Date().toISOString().slice(0, 10);

/** sha256 of the files in name order: the same upload always gives the same digest. */
export function filesDigest(files: Record<string, string>): string {
  const h = createHash("sha256");
  for (const name of Object.keys(files).sort()) h.update(`${name}\0${files[name]}\0`);
  return h.digest("hex");
}

function counts(report: PackReport) {
  return {
    errors: report.findings.filter((f) => f.level === "error").length,
    warnings: report.findings.filter((f) => f.level === "warning").length,
  };
}

/** Runs the validator and times it: the engine reads no clock, the service does (ADR 0017). */
function check(files: Record<string, string>, date: string, walks?: number) {
  const t = performance.now();
  const r = validatePack(files, { date, ...(walks === undefined ? {} : { walks }) });
  return { ...r, durationMs: Math.round(performance.now() - t) };
}

// ---------------------------------------------------------------------------------------------
// Tenants: the catalogue a product can start from

export interface PackCatalogueEntry {
  /** "<pack>/<product>", the id the "new product" dialog sends back. */
  id: string;
  packId: string;
  packName: string;
  version: number;
  /** "<pack>@<version>", recorded on the product it creates. */
  source: string;
  document: DraftDocument;
}

/**
 * Which packs a tenant may use (board P31): every pack, except those limited to chosen tenants that
 * do not include it. Platform tables, read without tenant RLS and filtered here by organization.
 */
export async function packAllowed(db: Db, organizationId: string): Promise<(packId: string) => boolean> {
  const [limited, mine] = await Promise.all([
    db
      .select({ packId: industryPackAccess.packId })
      .from(industryPackAccess)
      .where(eq(industryPackAccess.audience, "selected")),
    db
      .select({ packId: industryPackTenants.packId })
      .from(industryPackTenants)
      .where(eq(industryPackTenants.organizationId, organizationId)),
  ]);
  const closed = new Set(limited.map((r) => r.packId));
  for (const r of mine) closed.delete(r.packId);
  return (packId) => !closed.has(packId);
}

/** One published version of a pack, with the document each of its products gives a tenant. */
export interface PublishedPack {
  packId: string;
  name: string;
  description: string | null;
  version: number;
  products: { id: string; document: DraftDocument }[];
}

const builtInVersion = (b: (typeof builtInPacks)[number]): PublishedPack => ({
  packId: b.id,
  name: b.name,
  description: (JSON.parse(b.files[PACK_MANIFEST] ?? "{}") as { description?: string }).description ?? null,
  version: b.version,
  products: b.products.map((p) => ({ id: p.id, document: p.document })),
});

/**
 * Every published version of the packs a tenant may use, the newest of each first. A pack that has a version in the
 * database is decided there (published or withdrawn); the packs in the repository fill in the ids the database does
 * not know yet.
 */
export async function publishedPacks(db: Db, organizationId: string): Promise<Map<string, PublishedPack[]>> {
  const allowed = await packAllowed(db, organizationId);
  const rows = await db
    .select({
      packId: industryPackVersions.packId,
      name: industryPacks.name,
      version: industryPackVersions.version,
      status: industryPackVersions.status,
      products: industryPackVersions.products,
      description: sql<string | null>`${industryPackVersions.report}->'pack'->>'description'`,
    })
    .from(industryPackVersions)
    .innerJoin(industryPacks, eq(industryPacks.id, industryPackVersions.packId))
    .where(inArray(industryPackVersions.status, ["published", "withdrawn"]))
    .orderBy(industryPackVersions.packId, desc(industryPackVersions.version));
  const out = new Map<string, PublishedPack[]>();
  for (const { status, products, ...r } of rows) {
    if (!allowed(r.packId)) continue;
    const list = out.get(r.packId) ?? [];
    if (status === "published")
      list.push({
        ...r,
        products: (products as ValidatedProduct[]).map((p) => ({ id: `${r.packId}/${p.id}`, document: p.document })),
      });
    out.set(r.packId, list);
  }
  for (const b of builtInPacks) if (!out.has(b.id) && allowed(b.id)) out.set(b.id, [builtInVersion(b)]);
  return out;
}

/** The packs an organization installed or took away in its settings (boards C20, C30); none: it never chose. */
export async function packChoices(db: Db, organizationId: string) {
  const rows = await withTenant(db, { organizationId }, (tx) => tx.select().from(organizationPacks));
  return new Map(rows.map((r) => [r.packId, { installed: r.installed, version: r.version }]));
}

/**
 * The version of a pack an organization's new products start from: the one it installed, until it updates; the newest
 * when it never chose one, or when the one it had was withdrawn. A replaced built-in version is still readable.
 */
export function packInUse(versions: PublishedPack[], installed: number | undefined): PublishedPack | undefined {
  const [newest] = versions;
  if (!newest || installed === undefined || installed >= newest.version) return newest;
  const known = versions.find((v) => v.version === installed);
  if (known) return known;
  const replaced = versions.length === 1 ? builtInPackAt(newest.packId, installed) : undefined;
  return replaced ? builtInVersion(replaced) : newest;
}

/** What an organization's products can start from, product by product: every pack but the ones it took away. */
export async function packCatalogue(db: Db, organizationId: string): Promise<PackCatalogueEntry[]> {
  const [packs, choices] = await Promise.all([publishedPacks(db, organizationId), packChoices(db, organizationId)]);
  const out: PackCatalogueEntry[] = [];
  for (const [packId, versions] of packs) {
    const choice = choices.get(packId);
    if (choice?.installed === false) continue;
    const pack = packInUse(versions, choice?.version);
    for (const p of pack?.products ?? [])
      out.push({
        ...p,
        packId,
        packName: pack?.name ?? packId,
        version: pack?.version ?? 0,
        source: `${packId}@${pack?.version}`,
      });
  }
  return out.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

// ---------------------------------------------------------------------------------------------
// Platform console

export interface PackVersionRow {
  version: number;
  status: "draft" | "published" | "withdrawn";
  ok: boolean;
  errors: number;
  warnings: number;
  uploadedBy: string;
  uploadedAt: Date;
  publishedAt: Date | null;
  withdrawnAt: Date | null;
  /** Who published it, or uploaded it while it is a draft: the person's name; null for a built-in pack. */
  by: string | null;
  /** Tenants with a product started from this version. */
  tenants: number;
}

export interface PackSummary {
  id: string;
  name: string;
  sector: string;
  /** Shipped with the code (sectors/json), not uploaded: read-only until a newer version is uploaded. */
  builtIn: boolean;
  latest: PackVersionRow;
  published: number | null;
  productLabels: string[];
  tenants: number;
}

/** Board P28. */
export interface PackVersionReport {
  packId: string;
  name: string;
  version: number;
  status: PackVersionRow["status"];
  builtIn: boolean;
  report: PackReport;
  /** The engine that wrote this report: a commit on Vercel, "dev" locally. */
  engineVersion: string;
  validatedAt: Date;
}

/** Board P9: a tenant with products started from a pack. */
export interface PackTenant {
  id: string;
  name: string;
  versions: number[];
}

/** Board P31: who can use a pack. */
export interface PackAccess {
  audience: "all" | "selected";
  /** Every tenant, by name, with whether it is chosen and the versions it started products from. */
  tenants: { id: string; name: string; chosen: boolean; versions: number[] }[];
}

export interface PackDetail extends PackSummary {
  versions: PackVersionRow[];
  /** The report of the latest version. */
  report: PackReport;
}

async function packUsage(db: Db): Promise<{ source: string; organization_id: string }[]> {
  // node-postgres and PGlite both answer with { rows }.
  const res = (await db.execute(sql`select * from industry_pack_usage()`)) as unknown as {
    rows: { source: string; organization_id: string }[];
  };
  return res.rows;
}

/** Board P1 "Pacchetto": the packs each tenant started products from, by name. */
export async function packsByTenant(db: Db): Promise<Map<string, { id: string; name: string }[]>> {
  const usage = await packUsage(db);
  if (usage.length === 0) return new Map();
  const names = new Map((await packDetails(db)).map((p) => [p.id, p.name]));
  const out = new Map<string, { id: string; name: string }[]>();
  for (const r of usage) {
    const id = r.source.split("@")[0] ?? r.source;
    const list = out.get(r.organization_id) ?? [];
    if (!list.some((p) => p.id === id)) list.push({ id, name: names.get(id) ?? id });
    out.set(r.organization_id, list);
  }
  return out;
}

async function tenantsBySource(db: Db): Promise<Map<string, number>> {
  const res = { rows: await packUsage(db) };
  const out = new Map<string, number>();
  for (const r of res.rows) out.set(r.source, (out.get(r.source) ?? 0) + 1);
  return out;
}

function versionRow(
  v: typeof industryPackVersions.$inferSelect,
  tenants: Map<string, number>,
  names: Map<string, string> = new Map(),
): PackVersionRow {
  const report = v.report as PackReport;
  return {
    version: v.version,
    status: v.status,
    ok: report.ok,
    ...counts(report),
    uploadedBy: v.uploadedBy,
    uploadedAt: v.uploadedAt,
    publishedAt: v.publishedAt,
    withdrawnAt: v.withdrawnAt,
    by: names.get((v.status === "draft" ? null : v.publishedBy) ?? v.uploadedBy) ?? null,
    tenants: tenants.get(`${v.packId}@${v.version}`) ?? 0,
  };
}

/** Built-in packs never change within a deploy: validate each once per process, on demand. */
const builtInReports = new Map<string, PackReport>();
const builtInCheckedAt = new Map<string, Date>();
function builtInReport(b: (typeof builtInPacks)[number]): PackReport {
  let r = builtInReports.get(b.id);
  if (!r) {
    r = validatePack(b.files, { date: today() }).report;
    builtInReports.set(b.id, r);
    builtInCheckedAt.set(b.id, new Date());
  }
  return r;
}

function builtInSummary(b: (typeof builtInPacks)[number], tenants: Map<string, number>, at: Date): PackSummary {
  const latest: PackVersionRow = {
    version: b.version,
    status: "published",
    ok: true,
    errors: 0,
    warnings: 0,
    uploadedBy: "repository",
    uploadedAt: at,
    publishedAt: at,
    withdrawnAt: null,
    by: null,
    tenants: tenants.get(`${b.id}@${b.version}`) ?? 0,
  };
  return {
    id: b.id,
    name: b.name,
    sector: b.sector,
    builtIn: true,
    latest,
    published: b.version,
    productLabels: b.products.map((p) => p.document.model.label),
    tenants: latest.tenants,
  };
}

const EPOCH = new Date(Date.UTC(2026, 11, 19));

function summaryOf(d: PackDetail): PackSummary {
  const { versions: _versions, report: _report, ...summary } = d;
  return summary;
}

/** Uploaded packs with every version, then the built-in ones the database does not know yet. */
async function packDetails(db: Db): Promise<(PackDetail | PackSummary)[]> {
  const [packs, versions, tenants] = await Promise.all([
    db.select().from(industryPacks),
    db.select().from(industryPackVersions).orderBy(industryPackVersions.packId, desc(industryPackVersions.version)),
    tenantsBySource(db),
  ]);
  const people = [...new Set(versions.flatMap((v) => [v.uploadedBy, v.publishedBy].filter((x) => x !== null)))];
  const names = new Map(
    people.length
      ? (
          await db
            .select({ id: schema.user.id, name: personLabel })
            .from(schema.user)
            .where(inArray(schema.user.id, people))
        ).map((u) => [u.id, u.name] as const)
      : [],
  );
  const out: (PackDetail | PackSummary)[] = [];
  for (const p of packs) {
    const mine = versions.filter((v) => v.packId === p.id);
    const rows = mine.map((v) => versionRow(v, tenants, names));
    const [top] = mine;
    const [latest] = rows;
    if (!top || !latest) continue;
    const published = mine.find((v) => v.status === "published");
    const report = top.report as PackReport;
    out.push({
      id: p.id,
      name: p.name,
      sector: p.sector,
      builtIn: false,
      latest,
      published: published?.version ?? null,
      productLabels: report.products.map((x) => x.label),
      tenants: rows.reduce((n, r) => n + r.tenants, 0),
      versions: rows,
      report,
    });
  }
  for (const b of builtInPacks) if (!packs.some((p) => p.id === b.id)) out.push(builtInSummary(b, tenants, EPOCH));
  // Board P6: the packs tenants can use first, then the ones still in draft; by name within each.
  return out.sort(
    (a, b) => Number(a.published === null) - Number(b.published === null) || a.name.localeCompare(b.name, "it"),
  );
}

export const platformPackService = {
  /** Board P6. */
  async list(db: Db, ctx: PlatformContext): Promise<PackSummary[]> {
    assertPlatform(ctx, { pack: ["edit"] });
    return (await packDetails(db)).map((d) => ("versions" in d ? summaryOf(d) : d));
  },

  /** Board P6's third figure: tenants with at least one product started from any pack. */
  async tenantsUsing(db: Db, ctx: PlatformContext): Promise<number> {
    assertPlatform(ctx, { pack: ["edit"] });
    return new Set((await packUsage(db)).map((r) => r.organization_id)).size;
  },

  /** Board P9. */
  async get(db: Db, ctx: PlatformContext, packId: string): Promise<PackDetail> {
    assertPlatform(ctx, { pack: ["edit"] });
    const found = (await packDetails(db)).find((p) => p.id === packId);
    if (!found) throw new ServiceError("not_found", `no pack "${packId}"`);
    if ("versions" in found) return found;
    const b = builtInPacks.find((x) => x.id === packId);
    if (!b) throw new ServiceError("not_found", `no pack "${packId}"`);
    return { ...found, versions: [found.latest], report: builtInReport(b) };
  },

  /** Board P28: the full report of one version, with when and by which engine it was checked. */
  async report(db: Db, ctx: PlatformContext, packId: string, version: number): Promise<PackVersionReport> {
    assertPlatform(ctx, { pack: ["edit"] });
    const [v] = await db
      .select({
        name: industryPacks.name,
        status: industryPackVersions.status,
        report: industryPackVersions.report,
        engineVersion: industryPackVersions.engineVersion,
        validatedAt: industryPackVersions.validatedAt,
      })
      .from(industryPackVersions)
      .innerJoin(industryPacks, eq(industryPacks.id, industryPackVersions.packId))
      .where(and(eq(industryPackVersions.packId, packId), eq(industryPackVersions.version, version)));
    if (v) return { packId, version, builtIn: false, ...v, report: v.report as PackReport };
    const b = builtInPackAt(packId, version);
    if (!b) throw new ServiceError("not_found", `no version ${version} of pack "${packId}"`);
    const report = builtInReport(b);
    return {
      packId,
      version,
      builtIn: true,
      name: b.name,
      status: "published",
      report,
      engineVersion: engineVersion(),
      validatedAt: builtInCheckedAt.get(b.id) ?? new Date(),
    };
  },

  /** Board P9's download: the files of one version, as they were uploaded (or ship with the code). */
  async files(db: Db, ctx: PlatformContext, packId: string, version: number): Promise<Record<string, string>> {
    assertPlatform(ctx, { pack: ["edit"] });
    const [v] = await db
      .select({ files: industryPackVersions.files })
      .from(industryPackVersions)
      .where(and(eq(industryPackVersions.packId, packId), eq(industryPackVersions.version, version)));
    if (v) return v.files as Record<string, string>;
    const b = builtInPackAt(packId, version);
    if (!b) throw new ServiceError("not_found", `no version ${version} of pack "${packId}"`);
    return b.files;
  },

  /** Board P9's tenants: who started products from the pack, and from which versions. */
  async tenants(db: Db, ctx: PlatformContext, packId: string): Promise<PackTenant[]> {
    assertPlatform(ctx, { pack: ["edit"] });
    const mine = (await packUsage(db)).filter((r) => r.source.slice(0, r.source.lastIndexOf("@")) === packId);
    if (mine.length === 0) return [];
    const orgs = await db
      .select({ id: schema.organization.id, name: schema.organization.name })
      .from(schema.organization)
      .where(inArray(schema.organization.id, [...new Set(mine.map((r) => r.organization_id))]));
    return orgs
      .map((o) => ({
        id: o.id,
        name: o.name,
        versions: [
          ...new Set(
            mine
              .filter((r) => r.organization_id === o.id)
              .map((r) => Number(r.source.slice(r.source.lastIndexOf("@") + 1))),
          ),
        ].sort((a, b) => a - b),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "it"));
  },

  /** Board P31: who can use a pack, with every tenant to choose from. */
  async access(db: Db, ctx: PlatformContext, packId: string): Promise<PackAccess> {
    assertPlatform(ctx, { pack: ["edit"] });
    const [[row], chosen, orgs, used] = await Promise.all([
      db.select().from(industryPackAccess).where(eq(industryPackAccess.packId, packId)),
      db
        .select({ id: industryPackTenants.organizationId })
        .from(industryPackTenants)
        .where(eq(industryPackTenants.packId, packId)),
      db.select({ id: schema.organization.id, name: schema.organization.name }).from(schema.organization),
      this.tenants(db, ctx, packId),
    ]);
    const picked = new Set(chosen.map((r) => r.id));
    const versions = new Map(used.map((t) => [t.id, t.versions]));
    return {
      audience: row?.audience ?? "all",
      tenants: orgs
        .map((o) => ({ id: o.id, name: o.name, chosen: picked.has(o.id), versions: versions.get(o.id) ?? [] }))
        .sort((a, b) => a.name.localeCompare(b.name, "it")),
    };
  },

  /**
   * Board P31: limits a pack to chosen tenants, or opens it to every tenant. The products a tenant
   * already made never change: a tenant left out stops seeing the pack for a new product and its new
   * versions. The choice is kept when the pack goes back to every tenant.
   */
  async setAccess(
    db: Db,
    ctx: PlatformContext,
    packId: string,
    input: { audience: "all" | "selected"; tenantIds: string[] },
  ): Promise<PackAccess> {
    assertPlatform(ctx, { pack: ["edit"] });
    if (input.audience !== "all" && input.audience !== "selected")
      throw new ServiceError("invalid", `unknown audience "${String(input.audience)}"`);
    if (!(await packDetails(db)).some((p) => p.id === packId))
      throw new ServiceError("not_found", `no pack "${packId}"`);
    const ids = [...new Set(input.tenantIds)];
    if (input.audience === "selected" && ids.length === 0)
      throw new ServiceError("invalid", "choose at least one tenant, or withdraw the version instead");
    const before = await this.access(db, ctx, packId);
    const known = new Set(before.tenants.map((t) => t.id));
    const unknown = ids.filter((id) => !known.has(id));
    if (unknown.length) throw new ServiceError("invalid", `no tenant "${unknown[0]}"`);
    await db.transaction(async (tx) => {
      await tx
        .insert(industryPackAccess)
        .values({ packId, audience: input.audience, updatedBy: ctx.userId })
        .onConflictDoUpdate({
          target: industryPackAccess.packId,
          set: { audience: input.audience, updatedBy: ctx.userId, updatedAt: new Date() },
        });
      if (input.audience === "selected") {
        await tx.delete(industryPackTenants).where(eq(industryPackTenants.packId, packId));
        await tx
          .insert(industryPackTenants)
          .values(ids.map((organizationId) => ({ packId, organizationId, grantedBy: ctx.userId })));
      }
      const was = new Set(before.tenants.filter((t) => t.chosen).map((t) => t.id));
      await platformAuditService.record(tx, {
        actorId: ctx.userId,
        action: "pack.access",
        details: {
          packId,
          audience: input.audience,
          from: before.audience,
          ...(input.audience === "selected"
            ? { added: ids.filter((id) => !was.has(id)), removed: [...was].filter((id) => !ids.includes(id)) }
            : {}),
        },
      });
    });
    return this.access(db, ctx, packId);
  },

  /**
   * Board P27: upload a pack. It always lands as a draft with its report, even when it fails, so
   * the operator sees what to fix. Uploading again the same version replaces a draft; a version
   * that was published or withdrawn is never replaced.
   */
  async upload(
    db: Db,
    ctx: PlatformContext,
    files: Record<string, string>,
    /** `walks` lowers the 500 random walks per product, for tests only. */
    opts: { date?: string; walks?: number } = {},
  ): Promise<{ packId: string; version: number; report: PackReport }> {
    assertPlatform(ctx, { pack: ["edit"] });
    const { report, products: validated, durationMs } = check(files, opts.date ?? today(), opts.walks);
    if (!report.pack)
      throw new ServiceError("invalid", "the files are not a pack: pack.json is missing or unreadable", report);
    const { id: packId, version, name, sector } = report.pack;
    const builtIn = builtInPacks.find((b) => b.id === packId);
    if (builtIn && version <= builtIn.version)
      throw new ServiceError(
        "conflict",
        `${packId} v${builtIn.version} ships with the app: upload v${builtIn.version + 1} or later`,
      );
    return db.transaction(async (tx) => {
      const [existing] = await tx.select().from(industryPacks).where(eq(industryPacks.id, packId));
      if (!existing) await tx.insert(industryPacks).values({ id: packId, name, sector, createdBy: ctx.userId });
      else await tx.update(industryPacks).set({ name, sector }).where(eq(industryPacks.id, packId));
      const [current] = await tx
        .select({ status: industryPackVersions.status })
        .from(industryPackVersions)
        .where(and(eq(industryPackVersions.packId, packId), eq(industryPackVersions.version, version)))
        .for("update");
      if (current && current.status !== "draft")
        throw new ServiceError(
          "conflict",
          `${packId} v${version} is ${current.status}: raise version in ${PACK_MANIFEST}`,
        );
      const [{ newest } = { newest: 0 }] = await tx
        .select({ newest: sql<number>`coalesce(max(${industryPackVersions.version}), 0)` })
        .from(industryPackVersions)
        .where(
          and(
            eq(industryPackVersions.packId, packId),
            inArray(industryPackVersions.status, ["published", "withdrawn"]),
          ),
        );
      if (version <= Number(newest))
        throw new ServiceError("conflict", `${packId} already has v${newest}: raise version in ${PACK_MANIFEST}`);
      const values = {
        files,
        filesSha256: filesDigest(files),
        report,
        products: validated,
        engineVersion: engineVersion(),
        validatedAt: new Date(),
        durationMs,
        uploadedBy: ctx.userId,
        uploadedAt: new Date(),
      };
      if (current)
        await tx
          .update(industryPackVersions)
          .set(values)
          .where(and(eq(industryPackVersions.packId, packId), eq(industryPackVersions.version, version)));
      else await tx.insert(industryPackVersions).values({ packId, version, ...values });
      return { packId, version, report };
    });
  },

  /**
   * Board P29. Validated again with the engine running now, not the one of the upload; refused on
   * any error, and on warnings the operator has not confirmed.
   */
  async publish(
    db: Db,
    ctx: PlatformContext,
    packId: string,
    version: number,
    opts: { confirmWarnings?: boolean; date?: string; walks?: number } = {},
  ): Promise<{ report: PackReport }> {
    assertPlatform(ctx, { pack: ["publish"] });
    return db.transaction(async (tx) => {
      const [v] = await tx
        .select()
        .from(industryPackVersions)
        .where(and(eq(industryPackVersions.packId, packId), eq(industryPackVersions.version, version)))
        .for("update");
      if (!v) throw new ServiceError("not_found", `no version ${version} of pack "${packId}"`);
      if (v.status !== "draft") throw new ServiceError("conflict", `${packId} v${version} is already ${v.status}`);
      const { report, products: validated, durationMs } = check(v.files, opts.date ?? today(), opts.walks);
      const where = and(eq(industryPackVersions.packId, packId), eq(industryPackVersions.version, version));
      if (!report.ok) {
        await tx
          .update(industryPackVersions)
          .set({ report, products: [], engineVersion: engineVersion(), validatedAt: new Date(), durationMs })
          .where(where);
        throw new ServiceError("invalid", `${packId} v${version} does not pass validation`, report);
      }
      if (counts(report).warnings > 0 && !opts.confirmWarnings)
        throw new ServiceError("invalid", "confirm the warnings to publish", report);
      await tx
        .update(industryPackVersions)
        .set({
          report,
          products: validated,
          engineVersion: engineVersion(),
          validatedAt: new Date(),
          durationMs,
          status: "published",
          publishedBy: ctx.userId,
          publishedAt: new Date(),
          warningsConfirmed: counts(report).warnings > 0,
        })
        .where(where);
      await platformAuditService.record(tx, {
        actorId: ctx.userId,
        action: "pack.publish",
        details: { packId, version },
      });
      return { report };
    });
  },

  /** Board P30: new tenants can no longer start from it; their existing products do not change. */
  async withdraw(db: Db, ctx: PlatformContext, packId: string, version: number, reason: string) {
    assertPlatform(ctx, { pack: ["publish"] });
    if (!reason.trim()) throw new ServiceError("invalid", "a reason is required");
    const done = await db
      .update(industryPackVersions)
      .set({ status: "withdrawn", withdrawnBy: ctx.userId, withdrawnAt: new Date(), withdrawReason: reason.trim() })
      .where(
        and(
          eq(industryPackVersions.packId, packId),
          eq(industryPackVersions.version, version),
          eq(industryPackVersions.status, "published"),
        ),
      )
      .returning({ version: industryPackVersions.version });
    if (done.length === 0) throw new ServiceError("conflict", `${packId} v${version} is not a published version`);
    await platformAuditService.record(db, {
      actorId: ctx.userId,
      action: "pack.withdraw",
      reason: reason.trim(),
      details: { packId, version },
    });
  },

  /** A draft that will not be published: removed with its report. */
  async discard(db: Db, ctx: PlatformContext, packId: string, version: number) {
    assertPlatform(ctx, { pack: ["edit"] });
    const done = await db
      .delete(industryPackVersions)
      .where(
        and(
          eq(industryPackVersions.packId, packId),
          eq(industryPackVersions.version, version),
          eq(industryPackVersions.status, "draft"),
        ),
      )
      .returning({ version: industryPackVersions.version });
    if (done.length === 0) throw new ServiceError("conflict", `${packId} v${version} is not a draft`);
    const [{ n } = { n: 0 }] = await db
      .select({ n: count() })
      .from(industryPackVersions)
      .where(eq(industryPackVersions.packId, packId));
    if (Number(n) === 0) await db.delete(industryPacks).where(eq(industryPacks.id, packId));
  },
};
