import { can, modelService } from "@cpq-platform/services";
import { calledOf } from "@/lib/model/names";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { SimulateMap } from "./_components/simulate-map";
import { type SimulatedAttribute, SimulateView } from "./_components/simulate-view";

/**
 * Board E4: any combination on the draft, and what the engine decides, step by step. The choices live in `?s=`.
 * With `?view=graph`, board D42: the same configuration tried on the model's map.
 */
export default async function SimulatePage({
  params,
  searchParams,
}: PageProps<"/[locale]/app/products/[id]/simulate">) {
  const { id } = await params;
  const { s, view } = await searchParams;
  const ctx = await getServiceContext();
  const db = getDb();
  let selections: unknown = {};
  try {
    selections = typeof s === "string" ? JSON.parse(s) : {};
  } catch {
    selections = {};
  }
  const [overview, draft] = await found(
    Promise.all([modelService.getOverview(db, ctx, id), modelService.getDraft(db, ctx, id)]),
  );
  const mark = { number: draft.number, unchangedFrom: draft.unchangedFrom };
  if (view === "graph")
    return (
      <SimulateMap
        productId={id}
        code={productCode(overview.key)}
        mark={mark}
        document={draft.document}
        broken={draft.diagnostics.some((d) => d.level === "error")}
        canEdit={can(ctx, "model:edit")}
        today={new Date().toISOString().slice(0, 10)}
      />
    );
  const run = await modelService.simulate(db, ctx, id, selections);
  const attributes: SimulatedAttribute[] = draft.document.model.attributes.flatMap((a): SimulatedAttribute[] => {
    const label = a.label ?? a.id;
    if (a.type === "enum")
      return [
        { id: a.id, label, kind: "choice", options: a.options.map((o) => ({ id: o.id, label: o.label ?? o.id })) },
      ];
    if (a.type === "boolean") return [{ id: a.id, label, kind: "boolean" }];
    if (a.type === "quantity") return [{ id: a.id, label, kind: "number", unit: a.unit }];
    if (a.type === "integer" || a.type === "decimal") return [{ id: a.id, label, kind: "number", unit: null }];
    return [{ id: a.id, label, kind: "text" }];
  });
  const { rules, constraints, formulas } = draft.document.model;
  const names = Object.fromEntries([...rules, ...constraints, ...formulas].map((x) => [x.id, calledOf(x)]));
  return (
    <SimulateView
      productId={id}
      code={productCode(overview.key)}
      draft={mark}
      attributes={attributes}
      names={names}
      run={run}
      configureHref={overview.published ? `/app/configure/${id}` : null}
    />
  );
}
