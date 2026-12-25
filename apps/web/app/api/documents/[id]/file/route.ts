import { documentsService, ServiceError } from "@cpq-platform/services";
import { get } from "@vercel/blob";
import { requireServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";

/**
 * Board F10 «Apri»: a document from the private file store, to whoever may read the organization's models. The bytes
 * pass through here because the store gives them to no one else; they are shown in the browser, never run in it.
 */
export async function GET(_request: Request, { params }: RouteContext<"/api/documents/[id]/file">) {
  const token = process.env.FILES_BLOB_READ_WRITE_TOKEN;
  if (!token) return new Response(null, { status: 503 });
  try {
    const { id } = await params;
    const doc = await documentsService.get(getDb(), await requireServiceContext(), id);
    const file = await get(doc.pathname, { access: "private", token });
    if (!file || file.statusCode !== 200) return new Response(null, { status: 404 });
    return new Response(file.stream, {
      headers: {
        "Content-Type": doc.contentType,
        "Content-Length": String(file.blob.size),
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(doc.name)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox",
      },
    });
  } catch (e) {
    if (e instanceof ServiceError)
      return new Response(null, { status: e.code === "forbidden" ? 403 : e.code === "not_found" ? 404 : 400 });
    throw e;
  }
}
