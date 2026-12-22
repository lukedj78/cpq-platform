import { can, modelService } from "@cpq-platform/services";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { SimulateMap } from "./_components/simulate-map";

/** Wireframe D42: one configuration of the draft, tried on the model's map. */
export default async function SimulatePage({ params }: PageProps<"/[locale]/app/products/[id]/simulate">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  const db = getDb();
  const [overview, draft] = await Promise.all([
    modelService.getOverview(db, ctx, id),
    modelService.getDraft(db, ctx, id),
  ]);
  return (
    <SimulateMap
      productId={id}
      code={productCode(overview.key)}
      number={draft.number}
      document={draft.document}
      broken={draft.diagnostics.some((d) => d.level === "error")}
      canEdit={can(ctx, "model:edit")}
      today={new Date().toISOString().slice(0, 10)}
    />
  );
}
