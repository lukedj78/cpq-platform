import { platformPackService, ServiceError } from "@cpq-platform/services";
import { getDb } from "@/lib/server/db";
import { requirePlatformContext } from "@/lib/server/platform";

/** Board P28's "Scarica il report": the stored report as it is, for the pack's author. */
export async function GET(
  _req: Request,
  { params }: RouteContext<"/[locale]/platform/packs/[id]/versions/[version]/report.json">,
) {
  const { id, version } = await params;
  try {
    const ctx = await requirePlatformContext();
    const v = await platformPackService.report(getDb(), ctx, id, Number(version));
    const body = {
      pack: v.packId,
      version: v.version,
      engine: v.engineVersion,
      validatedAt: v.validatedAt,
      ...v.report,
    };
    return new Response(JSON.stringify(body, null, 2), {
      headers: {
        "content-type": "application/json",
        "content-disposition": `attachment; filename="${v.packId}-v${v.version}-report.json"`,
        "cache-control": "private, no-store",
      },
    });
  } catch (e) {
    if (e instanceof ServiceError) return new Response(null, { status: 404 });
    throw e;
  }
}
