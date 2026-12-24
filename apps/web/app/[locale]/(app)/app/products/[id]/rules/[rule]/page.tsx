import { can, modelService } from "@cpq-platform/services";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { RuleBuilder } from "./_components/rule-builder";

/** Wireframe D37: a Rule of the draft as a map of its conditions and of what they set off. An address with no such Rule opens the first. */
export default async function RulesPage({ params }: PageProps<"/[locale]/app/products/[id]/rules/[rule]">) {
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
