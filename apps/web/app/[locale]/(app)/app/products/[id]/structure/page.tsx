import { can, modelService } from "@cpq-platform/services";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { StructureMap } from "./_components/structure-map";

/** Wireframe D39: the draft's modules, what each one provides to the others and what it requires. */
export default async function StructurePage({ params }: PageProps<"/[locale]/app/products/[id]/structure">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  const db = getDb();
  const [overview, draft] = await found(
    Promise.all([modelService.getOverview(db, ctx, id), modelService.getDraft(db, ctx, id)]),
  );
  return (
    <StructureMap
      productId={id}
      code={productCode(overview.key)}
      initialDraft={draft}
      canEdit={can(ctx, "model:edit")}
    />
  );
}
