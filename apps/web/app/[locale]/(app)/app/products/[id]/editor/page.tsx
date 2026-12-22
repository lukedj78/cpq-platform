import { can, modelService } from "@cpq-platform/services";
import { refOf } from "@/lib/model/graph";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { MapEditor } from "./_components/map-editor";

/** Wireframe D3: the product's model as a map, read and changed through the draft's commands. */
export default async function EditorPage({ params, searchParams }: PageProps<"/[locale]/app/products/[id]/editor">) {
  const { id } = await params;
  // `?el=rule:r_07`: a link to one element (the dependency graph's).
  const { el } = await searchParams;
  const ctx = await getServiceContext();
  const db = getDb();
  const [overview, draft] = await Promise.all([
    modelService.getOverview(db, ctx, id),
    modelService.getDraft(db, ctx, id),
  ]);
  return (
    <MapEditor
      productId={id}
      code={productCode(overview.key)}
      base={overview.draft.base}
      initialDraft={draft}
      open={typeof el === "string" ? refOf(draft.document.model, el) : null}
      canEdit={can(ctx, "model:edit")}
    />
  );
}
