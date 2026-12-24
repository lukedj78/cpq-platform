import { can, modelService } from "@cpq-platform/services";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { DependencyMap } from "./_components/dependency-map";

/** Wireframe D38: what depends on what in the draft, and the conflicts, cycles and idle Rules in it. */
export default async function DependenciesPage({ params }: PageProps<"/[locale]/app/products/[id]/dependencies">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  const db = getDb();
  const [overview, draft, activity] = await found(
    Promise.all([
      modelService.getOverview(db, ctx, id),
      modelService.getDraft(db, ctx, id),
      modelService.ruleActivity(db, ctx, id),
    ]),
  );
  return (
    <DependencyMap
      productId={id}
      code={productCode(overview.key)}
      mark={{ number: draft.number, unchangedFrom: draft.unchangedFrom }}
      document={draft.document}
      diagnostics={draft.diagnostics}
      activity={activity}
      canEdit={can(ctx, "model:edit")}
    />
  );
}
