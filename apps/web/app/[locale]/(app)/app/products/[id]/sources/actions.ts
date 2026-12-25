"use server";

import { documentPrefix, documentsService, ServiceError } from "@cpq-platform/services";
import { del, head } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { convertDocument } from "@/lib/server/documents/convert";

export type RecordDocumentResult = { ok: true; id: string } | { ok: false; code: ServiceError["code"] | "no_store" };

/**
 * After the browser sent a file to the store (board F2), it is recorded from what the store says it holds, its size
 * and type, not from what the browser claimed. The service refuses a path outside the organization's folder. Then the
 * file is read as Markdown, after the answer.
 */
export async function recordDocumentAction(
  productId: string,
  input: { pathname: string; name: string },
): Promise<RecordDocumentResult> {
  const token = process.env.FILES_BLOB_READ_WRITE_TOKEN;
  if (!token) return { ok: false, code: "no_store" };
  try {
    const ctx = await requireServiceContext();
    if (!input.pathname.startsWith(documentPrefix(ctx.organizationId))) return { ok: false, code: "invalid" };
    const stored = await head(input.pathname, { token });
    const recorded = await documentsService
      .record(getDb(), ctx, {
        productId,
        name: input.name,
        pathname: stored.pathname,
        contentType: stored.contentType,
        sizeBytes: stored.size,
      })
      .catch(async (e: unknown) => {
        // A file the service refuses does not stay in the store.
        await del(stored.pathname, { token });
        throw e;
      });
    const { id } = recorded;
    // Read as Markdown once the answer has left (F4.2.2): the dialog does not wait for it.
    after(() => convertDocument(ctx, id));
    revalidatePath("/[locale]/app/products/[id]/sources", "page");
    return { ok: true, id };
  } catch (e) {
    if (e instanceof ServiceError) return { ok: false, code: e.code };
    throw e;
  }
}
