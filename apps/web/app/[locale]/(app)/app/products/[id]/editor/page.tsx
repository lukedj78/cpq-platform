import { can, modelService } from "@cpq-platform/services";
import { refOf } from "@/lib/model/graph";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { MapEditor } from "./_components/map-editor";

/** Wireframe D3: the product's model as a map, read and changed through the draft's commands. */
export default async function EditorPage({ params, searchParams }: PageProps<"/[locale]/app/products/[id]/editor">) {
  const { id } = await params;
  // `?el=rule:r_07`: a link to one element (the dependency graph's).
  const { el } = await searchParams;
  const ctx = await getServiceContext();
  const db = getDb();
  const [overview, draft] = await found(
    Promise.all([modelService.getOverview(db, ctx, id), modelService.getDraft(db, ctx, id)]),
  );
  return (
    <MapEditor
      // Once published, the page starts again on the next draft.
      key={overview.published?.number ?? "unpublished"}
      productId={id}
      code={productCode(overview.key)}
      base={overview.draft.base}
      initialDraft={draft}
      open={typeof el === "string" ? refOf(draft.document.model, el) : null}
      permissions={{
        edit: can(ctx, "model:edit"),
        approve: can(ctx, "model:approve"),
        publish: can(ctx, "model:publish"),
      }}
      userId={ctx.userId}
      nextNumber={(overview.published?.number ?? 0) + 1}
    />
  );
}
