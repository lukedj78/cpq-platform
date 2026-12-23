import { diffVersions } from "@cpq-platform/engine";
import { can, configurationService, modelService } from "@cpq-platform/services";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { CompareGraph, DRAFT, type Side } from "./compare-graph";

/** Wireframe D40: two versions, or the published one and the draft, on the model's map. */
export async function GraphPage({
  id,
  from: fromId,
  to: toId,
  changesOnly,
}: {
  id: string;
  from?: string;
  to?: string;
  changesOnly: boolean;
}) {
  const ctx = await getServiceContext();
  const db = getDb();
  const [overview, list, draft] = await Promise.all([
    modelService.getOverview(db, ctx, id),
    modelService.listVersions(db, ctx, id),
    modelService.getDraft(db, ctx, id),
  ]);
  const versions = [...list].sort((a, b) => b.number - a.number);
  const released: Side[] = versions.map((v) => ({
    id: v.id,
    draft: false,
    number: v.number,
    sha: v.documentSha256.slice(0, 7),
  }));
  const working: Side = { id: DRAFT, draft: true, number: draft.number, sha: null };
  // The draft against what it starts from, unless two versions were asked for.
  const to = released.find((v) => v.id === toId) ?? (draft.unchangedFrom === null ? working : released[0]);
  const target = to ?? working;
  const older = target.draft ? released : released.filter((v) => v.number < target.number);
  const from =
    released.find((v) => v.id === fromId && v.id !== target.id) ??
    (target.draft ? released.find((v) => v.id === draft.baseVersionId) : undefined) ??
    older[0] ??
    null;
  const [before, after, impact, facts] = await Promise.all([
    from ? modelService.getVersion(db, ctx, from.id).then((v) => v.document) : null,
    target.draft ? draft.document : modelService.getVersion(db, ctx, target.id).then((v) => v.document),
    // The configurations are saved on versions: a draft has no effect on them until it is published.
    from && !target.draft
      ? configurationService.impactOf(db, ctx, {
          fromVersionId: from.id,
          toVersionId: target.id,
          date: new Date().toISOString().slice(0, 10),
        })
      : null,
    modelService.changeFacts(db, ctx, id, {
      fromVersionId: from?.id ?? null,
      toVersionId: target.draft ? null : target.id,
    }),
  ]);
  const diff = diffVersions(
    before ?? {
      ...after,
      model: {
        ...after.model,
        modules: [],
        attributes: [],
        formulas: [],
        rules: [],
        constraints: [],
        visual: undefined,
        drawing: undefined,
      },
      priceLists: [],
    },
    after,
  );
  return (
    <CompareGraph
      productId={id}
      code={productCode(overview.key)}
      options={draft.unchangedFrom === null ? [working, ...released] : released}
      from={from}
      to={target}
      before={before}
      after={after}
      diff={diff}
      impact={impact}
      facts={facts}
      changesOnly={changesOnly}
      review={
        target.draft
          ? {
              draft,
              permissions: {
                edit: can(ctx, "model:edit"),
                approve: can(ctx, "model:approve"),
                publish: can(ctx, "model:publish"),
              },
              userId: ctx.userId,
              nextNumber: (overview.published?.number ?? 0) + 1,
            }
          : null
      }
    />
  );
}
