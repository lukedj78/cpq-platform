/**
 * Visual description: a renderer-neutral scene description of a configuration, for a
 * future 3D (or 2D) renderer. The model declares visual nodes whose presence and
 * parameters are expressions over attributes and formulas; the engine only evaluates them.
 * It knows nothing about meshes, materials or cameras.
 */
import type { CompiledModel } from "./compile.ts";
import { singletonValue } from "./domain.ts";
import { resolve } from "./engine.ts";
import { evalAV, evalB } from "./eval.ts";
import { compileExpr } from "./expr-compile.ts";
import type { Selections } from "./schema.ts";

export type VisualValue = number | string | boolean | string[] | null;

export interface VisualPart {
  id: string;
  part: string;
  index?: number;
  count?: number;
  params: Record<string, VisualValue>;
}

export interface VisualDescription {
  schemaVersion: "visual/0";
  product: { id: string; version: number };
  kind: string;
  units: "mm";
  /** false when some part or parameter depends on attributes still open. */
  complete: boolean;
  unresolved: string[];
  parts: VisualPart[];
}

export function describeVisual(cm: CompiledModel, selections: Selections): VisualDescription | { error: string } {
  const v = cm.model.visual;
  if (!v) return { error: "model has no visual description" };
  const res = resolve(cm, selections);
  if (!res.propagation.ok) return { error: "configuration is inconsistent" };
  const env = res.env;
  const parts: VisualPart[] = [];
  const unresolved: string[] = [];
  for (const node of v.nodes) {
    if (node.when) {
      const w = evalB(compileExpr(cm, node.when, `visual ${node.id}`), env, cm);
      if (!w.T) continue;
      if (w.F) {
        unresolved.push(`${node.id}.when`);
        continue;
      }
    }
    const params: Record<string, VisualValue> = {};
    for (const [k, e] of Object.entries(node.params)) {
      const x = evalAV(compileExpr(cm, e, `visual ${node.id}.${k}`), env, cm);
      const val = singletonValue(x);
      if (val === undefined) {
        params[k] = null;
        unresolved.push(`${node.id}.${k}`);
      } else params[k] = val;
    }
    if (node.repeat) {
      const r = evalAV(compileExpr(cm, node.repeat, `visual ${node.id}.repeat`), env, cm);
      const count = r.t === "n" && r.lo === r.hi ? r.lo : undefined;
      if (count === undefined) {
        unresolved.push(`${node.id}.repeat`);
        continue;
      }
      for (let i = 0; i < count; i++) parts.push({ id: `${node.id}[${i}]`, part: node.part, index: i, count, params });
    } else parts.push({ id: node.id, part: node.part, params });
  }
  return {
    schemaVersion: "visual/0",
    product: { id: cm.model.id, version: cm.model.version },
    kind: v.kind,
    units: "mm",
    complete: unresolved.length === 0,
    unresolved,
    parts,
  };
}
