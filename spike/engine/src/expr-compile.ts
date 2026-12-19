import type { Expr } from "./ast.js";
import type { CExpr, CompiledModel } from "./compile.js";

const cache = new WeakMap<CompiledModel, WeakMap<object, CExpr>>();

/** Compile (and memoise per model) an expression that lives outside the model: price conditions, visual params. */
export function compileExpr(cm: CompiledModel, e: unknown, where: string): CExpr {
  let m = cache.get(cm);
  if (!m) cache.set(cm, (m = new WeakMap()));
  const hit = m.get(e as object);
  if (hit) return hit;
  const [c] = cm.compileExpr(e as Expr, where);
  m.set(e as object, c);
  return c;
}
