import type { Expr } from "./ast.ts";
import type { CExpr, CompiledModel } from "./compile.ts";

const cache = new WeakMap<CompiledModel, WeakMap<object, CExpr>>();

/** Compile (and memoise per model) an expression that lives outside the model: price conditions, visual params. */
export function compileExpr(cm: CompiledModel, e: unknown, where: string): CExpr {
  let m = cache.get(cm);
  if (!m) {
    m = new WeakMap();
    cache.set(cm, m);
  }
  const hit = m.get(e as object);
  if (hit) return hit;
  const [c] = cm.compileExpr(e as Expr, where);
  m.set(e as object, c);
  return c;
}
