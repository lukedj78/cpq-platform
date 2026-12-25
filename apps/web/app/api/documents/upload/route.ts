import { documentPolicy, documentPrefix, documentsService, ServiceError } from "@cpq-platform/services";
import { type HandleUploadBody, handleUpload } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { requireServiceContext } from "@/lib/server/context";

/**
 * Board F2: the browser sends a document straight to the private file store (up to 50 MB, over a Function's limit);
 * this route only signs the upload. It is signed for who may change models, for a file of an allowed type and size,
 * and only under the organization's own folder. The file is recorded afterwards, from what the store says it holds
 * (`recordDocumentAction`).
 */
export async function POST(request: Request) {
  const token = process.env.FILES_BLOB_READ_WRITE_TOKEN;
  if (!token) return NextResponse.json({ error: "no_store" }, { status: 503 });
  try {
    const body = (await request.json()) as HandleUploadBody;
    const json = await handleUpload({
      body,
      request,
      token,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const ctx = await requireServiceContext();
        const file = JSON.parse(clientPayload ?? "{}") as { name?: unknown; contentType?: unknown; size?: unknown };
        documentsService.check(ctx, { name: file.name, contentType: file.contentType, sizeBytes: file.size });
        if (!pathname.startsWith(documentPrefix(ctx.organizationId)) || pathname.includes(".."))
          throw new ServiceError("invalid", "not this organization's folder");
        return {
          allowedContentTypes: [...documentPolicy.contentTypes],
          maximumSizeInBytes: documentPolicy.maxBytes,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(json);
  } catch (e) {
    const code = e instanceof ServiceError ? e.code : "invalid";
    return NextResponse.json({ error: code }, { status: code === "forbidden" ? 403 : 400 });
  }
}
