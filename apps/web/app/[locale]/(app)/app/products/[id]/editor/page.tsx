import { can, modelService } from "@cpq-platform/services";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { MapEditor } from "./_components/map-editor";

/** Wireframe D3: the product's model as a map, read and changed through the draft's commands. */
export default async function EditorPage({ params }: PageProps<"/[locale]/app/products/[id]/editor">) {
  const { id } = await params;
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
      canEdit={can(ctx, "model:edit")}
    />
  );
}
