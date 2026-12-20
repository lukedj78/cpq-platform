/**
 * buildScene: VisualDescription (from the engine) + part library (from the pack) → SceneSpec.
 * Pure and renderer-neutral: no Babylon import, no clock, no randomness. Same inputs, same spec.
 */
import type { Expr } from "../../../packages/engine/src/ast.ts";
import type { VisualDescription, VisualPart, VisualValue } from "../../../packages/engine/src/visual.ts";

export type Vec3E = [Expr, Expr, Expr];
export interface Primitive {
  shape: "box" | "cylinder";
  when?: Expr;
  /** Draws the primitive `repeat` times, with `j` = 0..repeat-1. */
  repeat?: Expr;
  size: Vec3E;
  /** Centre. */
  at: Vec3E;
  /** Degrees, applied X then Y then Z. */
  rot?: Vec3E;
  /** Evaluates to a material code of the library. */
  material: Expr;
}
export interface MaterialSpec {
  color: string;
  roughness?: number;
  metallic?: number;
  alpha?: number;
  emissive?: boolean;
  stripes?: { color: string; everyMm: number };
}
export interface PartLibrary {
  schemaVersion: "parts/0";
  units: "mm";
  /** Named values, first alternative that resolves wins. */
  vars: Record<string, Expr[]>;
  backdrop?: Primitive[];
  parts: Record<string, Primitive[]>;
  materials: Record<string, MaterialSpec>;
}

export interface SceneMesh {
  /** node id, instance, primitive index and repeat: stable across configurations. */
  key: string;
  node: string;
  part: string;
  shape: "box" | "cylinder";
  size: [number, number, number];
  at: [number, number, number];
  rot: [number, number, number];
  material: string;
  /** true when the part still depends on open choices: drawn as a placeholder. */
  pending: boolean;
}
export interface SceneSpec {
  schemaVersion: "scene/0";
  units: "m";
  meshes: SceneMesh[];
  materials: Record<string, MaterialSpec>;
  /** Parts of the description that the library cannot draw (an error in pack validation). */
  missing: string[];
  bounds: { min: [number, number, number]; max: [number, number, number] };
}

type V = VisualValue | undefined;

function evaluate(e: Expr, look: (id: string) => V): V {
  const num = (x: Expr) => {
    const v = evaluate(x, look);
    return typeof v === "number" ? v : undefined;
  };
  switch (e.k) {
    case "lit":
      return e.v;
    case "ref":
      return look(e.id);
    case "not": {
      const v = evaluate(e.a, look);
      return typeof v === "boolean" ? !v : undefined;
    }
    case "and":
      return e.xs.every((x) => evaluate(x, look) === true);
    case "or":
      return e.xs.some((x) => evaluate(x, look) === true);
    case "cmp": {
      const a = evaluate(e.a, look);
      const b = evaluate(e.b, look);
      if (a === undefined || a === null || b === undefined || b === null) return undefined;
      switch (e.op) {
        case "==":
          return a === b;
        case "!=":
          return a !== b;
        case "<":
          return (a as number) < (b as number);
        case "<=":
          return (a as number) <= (b as number);
        case ">":
          return (a as number) > (b as number);
        case ">=":
          return (a as number) >= (b as number);
      }
      return undefined;
    }
    case "in": {
      const a = evaluate(e.a, look);
      return typeof a === "string" ? e.vs.includes(a) : undefined;
    }
    case "has": {
      const a = evaluate(e.a, look);
      return Array.isArray(a) ? a.includes(e.v) : undefined;
    }
    case "arith": {
      const a = num(e.a);
      const b = num(e.b);
      if (a === undefined || b === undefined) return undefined;
      if (e.op === "+") return a + b;
      if (e.op === "-") return a - b;
      if (e.op === "*") return a * b;
      return b === 0 ? undefined : a / b;
    }
    case "fn": {
      const xs = e.xs.map(num);
      if (xs.some((x) => x === undefined)) return undefined;
      const v = xs as number[];
      switch (e.f) {
        case "min":
          return Math.min(...v);
        case "max":
          return Math.max(...v);
        case "floor":
          return Math.floor(v[0]);
        case "ceil":
          return Math.ceil(v[0]);
        case "abs":
          return Math.abs(v[0]);
        case "round":
          return Math.round(v[0]);
        case "clamp":
          return Math.min(Math.max(v[0], v[1]), v[2]);
      }
      return undefined;
    }
    case "if": {
      const c = evaluate(e.c, look);
      if (c === true) return evaluate(e.t, look);
      if (c === false) return evaluate(e.e, look);
      return undefined;
    }
    default:
      return undefined;
  }
}

/** 0.1 mm grid, so the spec (and its hash) does not depend on floating-point noise. */
const q = (mm: number) => Math.round(mm * 10) / 10000;
const qd = (deg: number) => Math.round(deg * 100) / 100;

export function buildScene(desc: VisualDescription, lib: PartLibrary): SceneSpec {
  const byNode = new Map<string, VisualPart[]>();
  for (const p of desc.parts) {
    const key = p.id.replace(/\[\d+\]$/, "");
    if (!byNode.has(key)) byNode.set(key, []);
    byNode.get(key)!.push(p);
  }
  const nodeRef = (id: string): V => {
    const dot = id.indexOf(".");
    if (dot < 0) return undefined;
    const node = byNode.get(id.slice(0, dot));
    const field = id.slice(dot + 1);
    if (field === "present") return node !== undefined;
    if (!node) return undefined;
    if (field === "n") return node.length;
    const v = node[0].params[field];
    return v === null ? undefined : v;
  };
  const vars: Record<string, V> = {};
  const global = (id: string): V => (id in vars ? vars[id] : nodeRef(id));
  for (const [name, alts] of Object.entries(lib.vars)) {
    vars[name] = undefined;
    for (const a of alts) {
      const v = evaluate(a, global);
      if (v !== undefined && v !== null) {
        vars[name] = v;
        break;
      }
    }
  }

  const meshes: SceneMesh[] = [];
  const missing: string[] = [];
  const used = new Set<string>();
  const emit = (prims: Primitive[], node: string, part: string, look: (id: string) => V, pending: boolean, inst: string) => {
    prims.forEach((prim, pi) => {
      if (prim.when && evaluate(prim.when, look) !== true) return;
      const times = prim.repeat ? Number(evaluate(prim.repeat, look) ?? 0) : 1;
      for (let j = 0; j < times; j++) {
        const lj = (id: string): V => (id === "j" ? j : look(id));
        const ev = (x: Expr) => evaluate(x, lj);
        const size = prim.size.map(ev);
        const at = prim.at.map(ev);
        const rot = (prim.rot ?? []).map(ev);
        if ([...size, ...at].some((v) => typeof v !== "number")) {
          if (!pending) missing.push(`${inst}/${pi}`);
          continue;
        }
        let material = ev(prim.material);
        if (pending || typeof material !== "string" || !(material in lib.materials)) material = "pending";
        used.add(material as string);
        meshes.push({
          key: `${inst}/${pi}${prim.repeat ? `.${j}` : ""}`,
          node,
          part,
          shape: prim.shape,
          size: size.map((v) => q(v as number)) as [number, number, number],
          at: at.map((v) => q(v as number)) as [number, number, number],
          rot: [0, 1, 2].map((k) => qd(typeof rot[k] === "number" ? (rot[k] as number) : 0)) as [number, number, number],
          material: material as string,
          pending,
        });
      }
    });
  };

  if (lib.backdrop) emit(lib.backdrop, "backdrop", "backdrop", global, false, "backdrop");
  for (const p of desc.parts) {
    const prims = lib.parts[p.part];
    if (!prims) {
      missing.push(p.part);
      continue;
    }
    const node = p.id.replace(/\[\d+\]$/, "");
    const pending = Object.values(p.params).some((v) => v === null);
    const look = (id: string): V => {
      if (id === "i") return p.index ?? 0;
      if (id === "n") return p.count ?? byNode.get(node)?.length ?? 1;
      if (id.startsWith("self.")) {
        const v = p.params[id.slice(5)];
        return v === null ? undefined : v;
      }
      return global(id);
    };
    emit(prims, node, p.part, look, pending, p.id);
  }

  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const m of meshes) {
    if (m.node === "backdrop") continue;
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], m.at[k] - m.size[k] / 2);
      max[k] = Math.max(max[k], m.at[k] + m.size[k] / 2);
    }
  }
  const materials: Record<string, MaterialSpec> = {};
  for (const k of [...used].sort()) materials[k] = lib.materials[k] ?? lib.materials.pending;
  return { schemaVersion: "scene/0", units: "m", meshes, materials, missing, bounds: { min, max } };
}

/** Which meshes appeared, disappeared or changed between two scenes, by stable key. */
export function diffScenes(a: SceneSpec, b: SceneSpec): { added: string[]; removed: string[]; changed: string[] } {
  const A = new Map(a.meshes.map((m) => [m.key, JSON.stringify(m)]));
  const B = new Map(b.meshes.map((m) => [m.key, JSON.stringify(m)]));
  return {
    added: [...B.keys()].filter((k) => !A.has(k)),
    removed: [...A.keys()].filter((k) => !B.has(k)),
    changed: [...B.keys()].filter((k) => A.has(k) && A.get(k) !== B.get(k)),
  };
}
