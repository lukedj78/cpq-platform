import "server-only";
import { documentsService, passagesOf, type ServiceContext } from "@cpq-platform/services";
import { get, put } from "@vercel/blob";
import { getDb } from "@/lib/server/db";
import { errorFields, log } from "@/lib/server/log";
import { toMarkdown, UnreadableDocument } from "./to-markdown";

/**
 * Reads an uploaded document as Markdown (F4.2.2) and keeps it beside the file in the private store, at the file's
 * path plus `.md`, and its passages (F4.2.3); the document then reads `ready` with its pages, or `failed` with why.
 */
export async function convertDocument(ctx: ServiceContext, id: string): Promise<void> {
  const token = process.env.FILES_BLOB_READ_WRITE_TOKEN;
  if (!token) return;
  const db = getDb();
  const doc = await documentsService.get(db, ctx, id);
  await documentsService.setConversion(db, ctx, id, { status: "converting" });
  try {
    const stored = await get(doc.pathname, { access: "private", token });
    if (!stored?.stream) throw new UnreadableDocument("missing");
    const bytes = new Uint8Array(await new Response(stored.stream).arrayBuffer());
    const { markdown, pages } = await toMarkdown(bytes, doc.contentType);
    const md = await put(`${doc.pathname}.md`, markdown, {
      access: "private",
      token,
      contentType: "text/markdown; charset=utf-8",
      addRandomSuffix: false,
      allowOverwrite: true,
    });
    await documentsService.setConversion(db, ctx, id, {
      status: "ready",
      markdownPathname: md.pathname,
      pages,
      passages: passagesOf(markdown),
    });
  } catch (e) {
    const reason = e instanceof UnreadableDocument ? e.code : "error";
    if (!(e instanceof UnreadableDocument))
      log("error", "document conversion failed", { document: id, ...errorFields(e) });
    await documentsService.setConversion(db, ctx, id, { status: "failed", error: reason });
  }
}
