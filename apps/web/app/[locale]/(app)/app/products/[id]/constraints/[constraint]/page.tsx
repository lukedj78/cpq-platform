import { can, modelService } from "@cpq-platform/services";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { RuleBuilder } from "../../rules/[rule]/_components/rule-builder";

/** Wireframe D37 for a Constraint of the draft: what must hold, and when. An address with no such Constraint opens the first. */
export default async function ConstraintsPage({
  params,
}: PageProps<"/[locale]/app/products/[id]/constraints/[constraint]">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  const db = getDb();
  const [overview, draft] = await found(
    Promise.all([modelService.getOverview(db, ctx, id), modelService.getDraft(db, ctx, id)]),
  );
  return (
    <RuleBuilder
      productId={id}
      code={productCode(overview.key)}
      initialDraft={draft}
      canEdit={can(ctx, "model:edit")}
    />
  );
}
