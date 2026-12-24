import { type DraftDocument, SelectionsSchema } from "@cpq-platform/engine";
import { can, modelService } from "@cpq-platform/services";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { DrawingStudio } from "./_components/drawing-studio";

/** Board D20: the product's 2D drawing, its schema on one side and what the engine draws from it on the other. */
export default async function DrawingPage({ params }: PageProps<"/[locale]/app/products/[id]/drawing">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  const db = getDb();
  const [overview, draft, tests] = await found(
    Promise.all([
      modelService.getOverview(db, ctx, id),
      modelService.getDraft(db, ctx, id),
      modelService.listTestCases(db, ctx, id),
    ]),
  );
  const model: DraftDocument["model"] = draft.document.model;
  return (
    <DrawingStudio
      productId={id}
      code={productCode(overview.key)}
      model={model}
      tests={tests.flatMap((tc) => {
        const read = SelectionsSchema.safeParse(tc.selections);
        return read.success ? [{ id: tc.id, name: tc.name, selections: read.data }] : [];
      })}
      canEdit={can(ctx, "model:edit")}
    />
  );
}
