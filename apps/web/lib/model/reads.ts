import { type DraftDocument, type Expr, refsOf } from "@cpq-platform/engine";

/** The attributes an expression depends on, those its formulas are made from included. */
export function attributesBehind(model: DraftDocument["model"], expr: Expr): Set<string> {
  const out = new Set<string>();
  const seen = new Set<string>();
  const visit = (e: Expr) => {
    for (const id of refsOf(e)) {
      if (seen.has(id)) continue;
      seen.add(id);
      const formula = model.formulas.find((f) => f.id === id);
      if (formula) visit(formula.expr);
      else out.add(id);
    }
  };
  visit(expr);
  return out;
}
