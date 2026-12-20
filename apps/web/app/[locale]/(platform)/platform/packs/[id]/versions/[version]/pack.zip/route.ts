import { platformPackService, ServiceError } from "@cpq-platform/services";
import { strToU8, zipSync } from "fflate";
import { getDb } from "@/lib/server/db";
import { requirePlatformContext } from "@/lib/server/platform";

/** Board P9's "Scarica": the version's files in a .zip, ready to change and upload as the next one. */
export async function GET(
  _req: Request,
  { params }: RouteContext<"/[locale]/platform/packs/[id]/versions/[version]/pack.zip">,
) {
  const { id, version } = await params;
  try {
    const ctx = await requirePlatformContext();
    const files = await platformPackService.files(getDb(), ctx, id, Number(version));
    const zip = zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])), {
      level: 6,
    });
    return new Response(zip, {
      headers: {
        "content-type": "application/zip",
        "content-disposition": `attachment; filename="${id}-v${version}.zip"`,
        "cache-control": "private, no-store",
      },
    });
  } catch (e) {
    if (e instanceof ServiceError) return new Response(null, { status: 404 });
    throw e;
  }
}
