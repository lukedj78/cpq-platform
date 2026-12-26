/**
 * Documents an organization gives eve to read (roadmap F4.2, boards F2, F10, F11): price lists, spec sheets,
 * schedules, pictures. The bytes go straight from the browser to the private Blob store, under a path that starts
 * with the organization's own prefix; this service records them, lists them and forgets them. Reading them into
 * Markdown and passages comes after (F4.2.2, F4.2.3). Whoever may change models uploads and removes; whoever may read
 * models sees them.
 */
import { randomUUID } from "node:crypto";
import { type Db, schema, withTenant } from "@cpq-platform/db";
import { asc, desc, eq, isNull } from "drizzle-orm";
import { assertCan, type ServiceContext, ServiceError } from "./context.ts";
import type { Passage } from "./passages.ts";

const { documents, documentPassages, products } = schema;

/** Board F2: «PDF, Excel, Word, immagini · fino a 50 MB ciascuno». */
export const documentPolicy = {
  maxBytes: 50 * 1024 * 1024,
  contentTypes: [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/msword",
    "text/csv",
    "text/markdown",
    "text/plain",
    "image/jpeg",
    "image/png",
    "image/webp",
  ],
} as const;

/** Every document of an organization lives under this prefix in the store: an upload outside it is refused. */
export const documentPrefix = (organizationId: string) => `documents/${organizationId}/`;

/** How many characters of passages eve reads at a time. */
const readSize = 24_000;

export const documentKinds = ["price_list", "spec_sheet", "schedule", "interview", "image", "other"] as const;
export type DocumentKind = (typeof documentKinds)[number];
export const documentStatuses = ["uploaded", "converting", "ready", "failed"] as const;
export type DocumentStatus = (typeof documentStatuses)[number];

export interface DocumentRow {
  id: string;
  productId: string | null;
  name: string;
  kind: DocumentKind;
  contentType: string;
  sizeBytes: number;
  pages: number | null;
  status: DocumentStatus;
  createdAt: Date;
}

const nameOf = (v: unknown) => {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s || s.length > 200) throw new ServiceError("invalid", "name: 1 to 200 characters", { field: "name" });
  return s;
};

/** A first guess from the file alone; eve names the kind better once it has read it. */
export function kindOf(name: string, contentType: string): DocumentKind {
  if (contentType.startsWith("image/")) return "image";
  const n = name.toLowerCase();
  if (/listin|price|prezz/.test(n)) return "price_list";
  if (/scheda|spec|datasheet/.test(n)) return "spec_sheet";
  if (/abac|schedule/.test(n)) return "schedule";
  return "other";
}

const row = (d: typeof documents.$inferSelect): DocumentRow => ({
  id: d.id,
  productId: d.productId,
  name: d.name,
  kind: d.kind as DocumentKind,
  contentType: d.contentType,
  sizeBytes: d.sizeBytes,
  pages: d.pages,
  status: d.status as DocumentStatus,
  createdAt: d.createdAt,
});

export const documentsService = {
  /** Checks a file before the browser may send it: the same rules `record` applies to what arrived. */
  check(ctx: ServiceContext, input: { name: unknown; contentType: unknown; sizeBytes: unknown }) {
    assertCan(ctx, "model:edit");
    nameOf(input.name);
    if (!(documentPolicy.contentTypes as readonly string[]).includes(String(input.contentType)))
      throw new ServiceError("invalid", "unsupported file type", { field: "contentType" });
    const size = Number(input.sizeBytes);
    if (!Number.isInteger(size) || size <= 0 || size > documentPolicy.maxBytes)
      throw new ServiceError("invalid", "file too large", { field: "sizeBytes" });
  },

  /** Records a file already in the store. The path must be under the organization's prefix. */
  async record(
    db: Db,
    ctx: ServiceContext,
    input: { productId?: unknown; name: unknown; contentType: unknown; sizeBytes: unknown; pathname: unknown },
    now = new Date(),
  ): Promise<{ id: string }> {
    documentsService.check(ctx, input);
    const pathname = String(input.pathname ?? "");
    if (!pathname.startsWith(documentPrefix(ctx.organizationId)) || pathname.includes(".."))
      throw new ServiceError("invalid", "not this organization's file", { field: "pathname" });
    const name = nameOf(input.name);
    const contentType = String(input.contentType);
    const id = randomUUID();
    await withTenant(db, ctx, async (tx) => {
      let productId: string | null = null;
      if (input.productId !== undefined && input.productId !== null) {
        const [p] = await tx
          .select({ id: products.id })
          .from(products)
          .where(eq(products.id, String(input.productId)));
        if (!p) throw new ServiceError("not_found", "no such product");
        productId = p.id;
      }
      await tx.insert(documents).values({
        id,
        organizationId: ctx.organizationId,
        productId,
        name,
        kind: kindOf(name, contentType),
        contentType,
        sizeBytes: Number(input.sizeBytes),
        pathname,
        uploadedBy: ctx.userId,
        createdAt: now,
        updatedAt: now,
      });
    });
    return { id };
  },

  /** A product's documents, newest first; without a product, the organization's documents tied to none. */
  async list(db: Db, ctx: ServiceContext, input: { productId?: string | null } = {}): Promise<DocumentRow[]> {
    assertCan(ctx, "model:read");
    return withTenant(db, ctx, async (tx) => {
      const rows = await tx
        .select()
        .from(documents)
        .where(input.productId ? eq(documents.productId, input.productId) : isNull(documents.productId))
        .orderBy(desc(documents.createdAt));
      return rows.map(row);
    });
  },

  /** One document, with where its bytes are in the store (to open it, board F10 «Apri»). */
  async get(db: Db, ctx: ServiceContext, id: string): Promise<DocumentRow & { pathname: string }> {
    assertCan(ctx, "model:read");
    return withTenant(db, ctx, async (tx) => {
      const [d] = await tx.select().from(documents).where(eq(documents.id, id));
      if (!d) throw new ServiceError("not_found", "no such document");
      return { ...row(d), pathname: d.pathname };
    });
  },

  /**
   * Where a document's reading stands (F4.2.2): `converting` while its Markdown is made, `ready` with the Markdown's
   * path and its pages, `failed` with why. The Markdown's path must be under the organization's prefix.
   */
  async setConversion(
    db: Db,
    ctx: ServiceContext,
    id: string,
    to:
      | { status: "converting" }
      | { status: "ready"; markdownPathname: string; pages: number | null; passages?: Passage[] }
      | { status: "failed"; error: string },
    now = new Date(),
  ): Promise<void> {
    assertCan(ctx, "model:edit");
    if (to.status === "ready" && !to.markdownPathname.startsWith(documentPrefix(ctx.organizationId)))
      throw new ServiceError("invalid", "not this organization's file", { field: "markdownPathname" });
    const patch =
      to.status === "ready"
        ? { status: to.status, markdownPathname: to.markdownPathname, pages: to.pages, error: null }
        : to.status === "failed"
          ? { status: to.status, error: to.error.slice(0, 500) }
          : { status: to.status, error: null };
    await withTenant(db, ctx, async (tx) => {
      const [d] = await tx
        .update(documents)
        .set({ ...patch, updatedAt: now })
        .where(eq(documents.id, id))
        .returning({ id: documents.id });
      if (!d) throw new ServiceError("not_found", "no such document");
      if (to.status !== "ready") return;
      // A document read again keeps only its new passages (F4.2.3).
      await tx.delete(documentPassages).where(eq(documentPassages.documentId, id));
      const rows = (to.passages ?? []).map((p) => ({
        id: randomUUID(),
        organizationId: ctx.organizationId,
        documentId: id,
        position: p.position,
        page: p.page,
        heading: p.heading,
        text: p.text,
        createdAt: now,
      }));
      for (let i = 0; i < rows.length; i += 500) await tx.insert(documentPassages).values(rows.slice(i, i + 500));
    });
  },

  /** A document's passages in order, each with its page and heading (F4.2.3): what eve quotes, and where from. */
  async passages(db: Db, ctx: ServiceContext, id: string): Promise<Passage[]> {
    assertCan(ctx, "model:read");
    return withTenant(db, ctx, async (tx) => {
      const [d] = await tx.select({ id: documents.id }).from(documents).where(eq(documents.id, id));
      if (!d) throw new ServiceError("not_found", "no such document");
      return tx
        .select({
          position: documentPassages.position,
          page: documentPassages.page,
          heading: documentPassages.heading,
          text: documentPassages.text,
        })
        .from(documentPassages)
        .where(eq(documentPassages.documentId, id))
        .orderBy(asc(documentPassages.position));
    });
  },

  /**
   * One reading of a document for eve (F4.3): its passages from `from` on, as many as fit in {@link readSize}
   * characters, and where the next reading starts (null at the end).
   */
  async read(
    db: Db,
    ctx: ServiceContext,
    id: string,
    from = 0,
  ): Promise<{ document: string; passages: Passage[]; next: number | null }> {
    const d = await documentsService.get(db, ctx, id);
    if (d.status !== "ready") throw new ServiceError("conflict", `the document is ${d.status}: nothing to read yet`);
    const rest = (await documentsService.passages(db, ctx, id)).filter((p) => p.position >= from);
    let size = 0;
    const end = rest.findIndex((p) => {
      size += p.text.length + (p.heading?.length ?? 0);
      return size > readSize;
    });
    // A passage is far shorter than a reading, so every reading moves on.
    return {
      document: d.name,
      passages: end === -1 ? rest : rest.slice(0, end),
      next: end === -1 ? null : (rest[end]?.position ?? null),
    };
  },

  /** Forgets a document and its passages; returns the store paths, for the caller to delete the bytes. */
  async remove(db: Db, ctx: ServiceContext, id: string): Promise<{ pathnames: string[] }> {
    assertCan(ctx, "model:edit");
    return withTenant(db, ctx, async (tx) => {
      const [d] = await tx
        .delete(documents)
        .where(eq(documents.id, id))
        .returning({ pathname: documents.pathname, markdown: documents.markdownPathname });
      if (!d) throw new ServiceError("not_found", "no such document");
      return { pathnames: [d.pathname, ...(d.markdown ? [d.markdown] : [])] };
    });
  },
};
