/**
 * Scene description for the 3D view (ADR 0018). buildScene turns the engine's VisualDescription and
 * a pack's part library into a SceneSpec: primitives, transforms and materials, in metres. Pure and
 * renderer-neutral like the rest of the engine: no renderer import, no clock, no randomness, numbers
 * on a 0.1 mm grid. Same description + same library = same spec. The renderer (viewer-3d, Babylon.js)
 * only realises the spec; it never reads selections, rules or prices.
 *
 * The library is sector data shipped by the pack (`<product>.parts.json`): the engine knows a part
 * only by the string the model's visual block gives it.
 */
import { z } from "zod";
import type { Expr } from "./ast.ts";
import { exprSchema } from "./schema.ts";
import type { VisualDescription, VisualPart, VisualValue } from "./visual.ts";

/** A library refers to its vars (W, H…), `i`, `n`, `j`, `self.<param>` and `<node>.<param>`. */
const LibExprSchema = exprSchema(
  z.string().regex(/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)?$/, "a var, self.<param> or <node>.<param>"),
);
const vec3 = z.tuple([LibExprSchema, LibExprSchema, LibExprSchema]);

export const PrimitiveSchema = z
  .object({
    /**
     * box and cylinder; `ring`, a rectangular frame whose cross-section is `section` (a window's frame and sash, a
     * door's, a picture's), mitred at the corners; `lathe`, `section` turned around the vertical axis (a knob, a
     * hinge's barrel); `sweep`, `section` drawn along `path` (a lever, a handrail).
     */
    shape: z.enum(["box", "cylinder", "ring", "lathe", "sweep"]),
    when: LibExprSchema.optional(),
    /** Draws the primitive `repeat` times, with `j` = 0..repeat-1 in its expressions. */
    repeat: LibExprSchema.optional(),
    /**
     * Box: width, height, depth. Cylinder: diameter, height, diameter. Ring: outer width and height, and depth.
     * Lathe and sweep: the extent they fill, for the scene's bounds. In mm.
     */
    size: vec3,
    /**
     * In mm. Ring: the cross-section as [inset from the outer edge, z], a closed outline. Lathe: [radius, y], from the
     * bottom up. Sweep: [x, y] around the path, a closed outline.
     */
    section: z
      .array(z.tuple([LibExprSchema, LibExprSchema]))
      .min(2)
      .max(64)
      .optional(),
    /** Scenery that casts the sun's shadow (a wall's edge into the opening, a sill on the wall below). */
    shadow: z.boolean().optional(),
    /** A name for the piece (handle, hinge), so the view can bring it close while it is being chosen (`focus`). */
    tag: z
      .string()
      .regex(/^[a-z][a-z0-9_]*$/)
      .optional(),
    /** Not drawn: a place and a size for the view to bring close (the corner of a profile), named by `tag`. */
    anchor: z.boolean().optional(),
    /**
     * How the piece moves when the product is shown open (a sash swinging on its hinges, a slat tilting, a panel
     * sliding): turned by `angle` degrees about the `axis` line through `pivot`, then moved by `slide`, in mm.
     * Shown only, never priced or checked.
     */
    open: z
      .object({
        pivot: vec3,
        /** Evaluates to "x", "y" or "z". */
        axis: LibExprSchema,
        angle: LibExprSchema,
        slide: vec3.optional(),
      })
      .strict()
      .optional(),
    /** Sweep: the points the section travels through, in mm from the centre. */
    path: z.array(vec3).min(2).max(64).optional(),
    /** Sweep: how large the section is at each point of the path (1 = as drawn), to round off or taper an end. */
    pathScale: z.array(LibExprSchema).min(2).max(64).optional(),
    /** Centre, in mm: x across the width, y up, z from the wall (0) to the front. */
    at: vec3,
    /** Degrees, applied X then Y then Z. */
    rot: vec3.optional(),
    /** Evaluates to a code of `materials`. */
    material: LibExprSchema,
  })
  .strict();
export type Primitive = z.infer<typeof PrimitiveSchema>;

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "colours are #RRGGBB");
export const MaterialSchema = z
  .object({
    color: hex,
    roughness: z.number().min(0).max(1).optional(),
    metallic: z.number().min(0).max(1).optional(),
    alpha: z.number().min(0).max(1).optional(),
    emissive: z.boolean().optional(),
    stripes: z.object({ color: hex, everyMm: z.number().positive() }).strict().optional(),
    /**
     * A surface image of the platform's scenery set (plaster, a wooden floor), tinted by `color` and repeated every
     * `tileMm` along the faces. Scenery only: the viewer draws the colour alone if it doesn't know the image.
     */
    texture: z
      .object({ name: z.string().regex(/^[a-z][a-z0-9_]*$/), tileMm: z.number().positive() })
      .strict()
      .optional(),
    /** Not lit by the scene: a view through a window shows as it was photographed. */
    unlit: z.boolean().optional(),
  })
  .strict();
export type MaterialSpec = z.infer<typeof MaterialSchema>;

const code = z.string().regex(/^[a-z][a-z0-9_]*$/, "codes are snake_case");

export const PartLibrarySchema = z
  .object({
    schemaVersion: z.literal("parts/0"),
    /** The product of the pack this library draws. */
    product: code,
    units: z.literal("mm"),
    /** Named values for every part: the first alternative that resolves wins. */
    vars: z.record(z.string().regex(/^[A-Za-z][A-Za-z0-9_]*$/), z.array(LibExprSchema).min(1)).default({}),
    /** Context drawn once, not a part of the product (a wall the product is fixed to). */
    backdrop: z.array(PrimitiveSchema).default([]),
    /** Part name, as the model's visual block emits it → its primitives. */
    parts: z.record(z.string().min(1), z.array(PrimitiveSchema).min(1)),
    materials: z.record(code, MaterialSchema),
    /**
     * Where the person first looks from, in degrees: yaw turns from the front (+z) to the right, pitch rises above
     * the horizon. A window is seen from the room at eye height, a sofa from above.
     */
    view: z
      .object({
        yaw: z.number().min(-180).max(180),
        pitch: z.number().min(-10).max(85),
        /** How much closer than the product's own framing the camera starts: 1.4 fills more of the view. */
        zoom: z.number().min(0.5).max(3).optional(),
      })
      .strict()
      .optional(),
    /**
     * What to bring close while a choice is being made: the model's attribute id → the tags of the pieces it is
     * about (`maniglia` → the handle). An attribute not listed shows the whole product.
     */
    focus: z.record(z.string().min(1), z.array(z.string().regex(/^[a-z][a-z0-9_]*$/)).min(1)).optional(),
  })
  .strict();
export type PartLibrary = z.infer<typeof PartLibrarySchema>;
export type PartLibraryInput = z.input<typeof PartLibrarySchema>;

/** Drawn for parts that still depend on open choices, and for unknown material codes. */
export const PENDING_MATERIAL: MaterialSpec = { color: "#B9C2CC", roughness: 1, alpha: 0.35 };

/** At most this many primitives in one scene: a pack cannot make the viewer draw forever. */
export const SCENE_LIMIT = 5000;

export interface SceneMesh {
  /** Node id, instance, primitive index and repeat: stable across configurations. */
  key: string;
  node: string;
  part: string;
  shape: "box" | "cylinder" | "ring" | "lathe" | "sweep";
  size: [number, number, number];
  /** Scenery that casts the sun's shadow. */
  shadow?: boolean;
  /** The piece's tag in the library, if it has one. */
  tag?: string;
  /** Not drawn: only a place for the view to bring close. */
  anchor?: boolean;
  /** The open pose: turned `angle` degrees about `axis` through `pivot` (metres), then moved by `slide` (metres). */
  open?: { pivot: [number, number, number]; axis: "x" | "y" | "z"; angle: number; slide: [number, number, number] };
  /** Ring, lathe and sweep: the section, in metres. */
  section?: [number, number][];
  /** Sweep: the path, in metres from `at`. */
  path?: [number, number, number][];
  /** Sweep: the section's scale at each point of the path. */
  pathScale?: number[];
  at: [number, number, number];
  rot: [number, number, number];
  material: string;
  /** True when the part still depends on open choices: drawn as a placeholder. */
  pending: boolean;
}

export interface SceneSpec {
  schemaVersion: "scene/0";
  units: "m";
  meshes: SceneMesh[];
  materials: Record<string, MaterialSpec>;
  /** Parts or primitives the library cannot draw for this description. */
  missing: string[];
  /** Material codes the library does not define (drawn as pending). */
  unknownMaterials: string[];
  /** True when the scene hit SCENE_LIMIT and was cut. */
  truncated: boolean;
  bounds: { min: [number, number, number]; max: [number, number, number] };
  /** The library's first view, when it names one. */
  view?: { yaw: number; pitch: number; zoom?: number };
  /** The library's focus: attribute id → tags of the pieces to bring close. */
  focus?: Record<string, string[]>;
}

type V = VisualValue | undefined;

function evaluate(e: Expr, look: (id: string) => V): V {
  const num = (x: Expr) => {
    const v = evaluate(x, look);
    return typeof v === "number" && Number.isFinite(v) ? v : undefined;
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
    case "implies": {
      const a = evaluate(e.a, look);
      return a === false || evaluate(e.b, look) === true;
    }
    case "cmp": {
      const a = evaluate(e.a, look);
      const b = evaluate(e.b, look);
      if (a === undefined || a === null || b === undefined || b === null) return undefined;
      if (e.op === "==") return a === b;
      if (e.op === "!=") return a !== b;
      if (typeof a !== "number" || typeof b !== "number") return undefined;
      if (e.op === "<") return a < b;
      if (e.op === "<=") return a <= b;
      if (e.op === ">") return a > b;
      return a >= b;
    }
    case "in": {
      const a = evaluate(e.a, look);
      return typeof a === "string" ? e.vs.includes(a) : undefined;
    }
    case "has": {
      const a = evaluate(e.a, look);
      return Array.isArray(a) ? a.includes(e.v) : undefined;
    }
    case "sum": {
      const a = evaluate(e.a, look);
      if (!Array.isArray(a)) return undefined;
      return e.w ? a.reduce((n, o) => n + (e.w?.[o] ?? 0), 0) : a.length;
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
          return Math.floor(v[0]!);
        case "ceil":
          return Math.ceil(v[0]!);
        case "abs":
          return Math.abs(v[0]!);
        case "round":
          return Math.round(v[0]!);
        case "clamp":
          return Math.min(Math.max(v[0]!, v[1]!), v[2]!);
        case "ceilTo":
          return v[1] ? Math.ceil(v[0]! / v[1]) * v[1] : undefined;
        case "floorTo":
          return v[1] ? Math.floor(v[0]! / v[1]) * v[1] : undefined;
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
      // lookup: a library reads part params, not data tables.
      return undefined;
  }
}

const mm = (x: number) => Math.round(x * 10) / 10000; // mm → m on a 0.1 mm grid
const deg = (x: number) => Math.round(x * 100) / 100;
const nodeOf = (p: VisualPart) => p.id.replace(/\[\d+\]$/, "");

export function buildScene(desc: VisualDescription, lib: PartLibrary): SceneSpec {
  const byNode = new Map<string, VisualPart[]>();
  for (const p of desc.parts) {
    const n = nodeOf(p);
    const list = byNode.get(n) ?? [];
    list.push(p);
    byNode.set(n, list);
  }
  // `<node>.<param>`, `<node>.n` (instances), `<node>.present`.
  const nodeRef = (id: string): V => {
    const dot = id.indexOf(".");
    if (dot < 0) return undefined;
    const node = byNode.get(id.slice(0, dot));
    const field = id.slice(dot + 1);
    if (field === "present") return node !== undefined;
    if (!node) return undefined;
    if (field === "n") return node.length;
    const v = node[0]!.params[field];
    return v === null ? undefined : v;
  };
  const vars = new Map<string, V>();
  const global = (id: string): V => (vars.has(id) ? vars.get(id) : nodeRef(id));
  for (const [name, alts] of Object.entries(lib.vars)) {
    vars.set(name, undefined);
    for (const a of alts) {
      const v = evaluate(a, global);
      if (v !== undefined && v !== null) {
        vars.set(name, v);
        break;
      }
    }
  }

  const meshes: SceneMesh[] = [];
  const missing: string[] = [];
  const unknown = new Set<string>();
  const used = new Set<string>();
  let truncated = false;
  const emit = (
    prims: Primitive[],
    node: string,
    part: string,
    look: (id: string) => V,
    pending: boolean,
    inst: string,
  ) => {
    prims.forEach((prim, pi) => {
      if (prim.when && evaluate(prim.when, look) !== true) return;
      const r = prim.repeat ? evaluate(prim.repeat, look) : 1;
      const times = typeof r === "number" && r > 0 ? Math.floor(r) : 0;
      for (let j = 0; j < times; j++) {
        if (meshes.length >= SCENE_LIMIT) {
          truncated = true;
          return;
        }
        const lj = (id: string): V => (id === "j" ? j : look(id));
        const nums = (xs: readonly Expr[]) => xs.map((x) => evaluate(x, lj));
        const size = nums(prim.size);
        const at = nums(prim.at);
        const rot = prim.rot ? nums(prim.rot) : [0, 0, 0];
        const section = (prim.section ?? []).map((p) => nums(p));
        const open = prim.open
          ? {
              pivot: nums(prim.open.pivot),
              axis: evaluate(prim.open.axis, lj),
              angle: evaluate(prim.open.angle, lj),
              slide: prim.open.slide ? nums(prim.open.slide) : [0, 0, 0],
            }
          : null;
        const path = (prim.path ?? []).map((p) => nums(p));
        const pathScale = prim.pathScale ? nums(prim.pathScale) : [];
        const flat = [...size, ...at, ...rot, ...section.flat(), ...path.flat(), ...pathScale];
        const moves = open
          ? [...open.pivot, open.angle, ...open.slide, ["x", "y", "z"].includes(open.axis as string) ? 0 : NaN]
          : [];
        if ([...flat, ...moves].some((v) => typeof v !== "number" || !Number.isFinite(v))) {
          if (!pending) missing.push(`${inst}/${pi}`);
          continue;
        }
        const m = evaluate(prim.material, lj);
        let material = "pending";
        if (!pending) {
          if (typeof m === "string" && m in lib.materials) material = m;
          else unknown.add(String(m));
        }
        used.add(material);
        meshes.push({
          key: `${inst}/${pi}${prim.repeat ? `.${j}` : ""}`,
          node,
          part,
          shape: prim.shape,
          size: (size as number[]).map(mm) as [number, number, number],
          at: (at as number[]).map(mm) as [number, number, number],
          rot: (rot as number[]).map(deg) as [number, number, number],
          ...(prim.tag ? { tag: prim.tag } : {}),
          ...(prim.shadow ? { shadow: true } : {}),
          ...(open
            ? {
                open: {
                  pivot: (open.pivot as number[]).map(mm) as [number, number, number],
                  axis: open.axis as "x" | "y" | "z",
                  angle: deg(open.angle as number),
                  slide: (open.slide as number[]).map(mm) as [number, number, number],
                },
              }
            : {}),
          ...(prim.anchor ? { anchor: true } : {}),
          ...(prim.section ? { section: section.map((p) => (p as number[]).map(mm) as [number, number]) } : {}),
          ...(prim.pathScale ? { pathScale: (pathScale as number[]).map((v) => Math.round(v * 1000) / 1000) } : {}),
          ...(prim.path ? { path: path.map((p) => (p as number[]).map(mm) as [number, number, number]) } : {}),
          material,
          pending,
        });
      }
    });
  };

  emit(lib.backdrop, "backdrop", "backdrop", global, false, "backdrop");
  for (const p of desc.parts) {
    const prims = lib.parts[p.part];
    if (!prims) {
      missing.push(p.part);
      continue;
    }
    const node = nodeOf(p);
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

  const min: [number, number, number] = [0, 0, 0];
  const max: [number, number, number] = [0, 0, 0];
  let first = true;
  for (const m of meshes) {
    if (m.node === "backdrop" || m.anchor) continue;
    for (let k = 0; k < 3; k++) {
      const lo = m.at[k]! - m.size[k]! / 2;
      const hi = m.at[k]! + m.size[k]! / 2;
      min[k] = first ? lo : Math.min(min[k]!, lo);
      max[k] = first ? hi : Math.max(max[k]!, hi);
    }
    first = false;
  }
  const materials: Record<string, MaterialSpec> = {};
  for (const k of [...used].sort()) materials[k] = k === "pending" ? PENDING_MATERIAL : lib.materials[k]!;
  return {
    schemaVersion: "scene/0",
    units: "m",
    meshes,
    materials,
    missing,
    unknownMaterials: [...unknown].sort(),
    truncated,
    bounds: { min, max },
    ...(lib.view ? { view: lib.view } : {}),
    ...(lib.focus ? { focus: lib.focus } : {}),
  };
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

/** Part names the model's visual block can emit: each needs an entry in the library. */
export function partsOfModel(model: { visual?: { nodes: { part: string }[] } }): string[] {
  return [...new Set((model.visual?.nodes ?? []).map((n) => n.part))].sort();
}
