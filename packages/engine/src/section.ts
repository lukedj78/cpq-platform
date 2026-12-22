import type { SceneMesh, SceneSpec } from "./scene.ts";

/**
 * The plan of a product as an architect draws it: the scene cut by a level plane and seen from above. Whatever the
 * plane cuts is drawn as its outline (a frame's two jambs, the sashes' profiles, the glass), the pieces that turn
 * about an upright axis show the arc they sweep, the ones that slide the way they go. It is the scene's own geometry,
 * so it follows every measure and every choice, and nothing in it knows what the product is: a pack that draws a
 * product in 3D draws its plan too. Deterministic like the scene: same choices, same version, same drawing.
 */

export interface SectionShape {
  /** A closed outline in the plan, in millimetres: x to the right, y towards the viewer (the scene's z). */
  points: [number, number][];
  /** The scene's material: the drawing picks a look from it (a see-through one is drawn as a line). */
  material: string;
  /** Scenery around the product (a wall), drawn lighter and cut off at the drawing's edge. */
  scenery: boolean;
}

export interface SectionSwing {
  /** The pivot, and the far edge of the piece closed and open, in millimetres. */
  pivot: [number, number];
  closed: [number, number];
  open: [number, number];
  /** Which way round the arc goes from closed to open, as SVG's sweep flag. */
  sweep: 0 | 1;
}

export interface SectionSlide {
  /** Along the piece, from where it is closed to where it slides open, in millimetres. */
  from: [number, number];
  to: [number, number];
}

export interface Section {
  units: "mm";
  /** The level of the cut, from the product's foot. */
  cut: number;
  /** The product's extent in the plan (the scenery left out), in millimetres. */
  bounds: { min: [number, number]; max: [number, number] };
  /** From the back to the front of the product's outermost piece (a window's frame), in millimetres. */
  depth: [number, number];
  /** The product's height, which the plan does not show. */
  height: number;
  shapes: SectionShape[];
  swings: SectionSwing[];
  slides: SectionSlide[];
}

const mm = (v: number) => Math.round(v * 10000) / 10;

/** A point of the mesh's own plan, turned by the mesh's rotation about the upright axis and set where it stands. */
function place(m: SceneMesh, x: number, z: number): [number, number] {
  const t = (m.rot[1] * Math.PI) / 180;
  const c = Math.cos(t);
  const s = Math.sin(t);
  return [mm(m.at[0] + x * c + z * s), mm(m.at[2] - x * s + z * c)];
}

/** Whether a turn about x or z tilts the piece: the plan then has no simple outline for it. */
const tilted = (m: SceneMesh) => Math.abs(m.rot[0]) > 0.01 || Math.abs(m.rot[2]) > 0.01;

function cutOf(m: SceneMesh, y: number): [number, number][][] {
  if (tilted(m)) return [];
  const [w, h, d] = m.size;
  if (m.shape === "box" || m.shape === "cylinder") {
    if (Math.abs(y - m.at[1]) > h / 2) return [];
    if (m.shape === "cylinder") {
      const r = w / 2;
      return [
        Array.from({ length: 24 }, (_, i) =>
          place(m, r * Math.cos((i * Math.PI) / 12), r * Math.sin((i * Math.PI) / 12)),
        ),
      ];
    }
    return [[place(m, -w / 2, -d / 2), place(m, w / 2, -d / 2), place(m, w / 2, d / 2), place(m, -w / 2, d / 2)]];
  }
  if (m.shape === "ring" && m.section && m.section.length > 2) {
    // A frame cut across its sides: each upright side shows the section, inset from its outer edge.
    if (Math.abs(y - m.at[1]) > h / 2) return [];
    const section = m.section;
    return [-1, 1].map((side) => section.map(([u, z]) => place(m, side * (w / 2 - u), z)));
  }
  // Lathes and sweeps (handles, hinges, fittings) are details the plan leaves to the 3D.
  return [];
}

/** The plan of the scene, cut `cut` metres above the product's foot (its middle when left out). */
export function sectionOf(spec: SceneSpec, cut?: number): Section | null {
  const product = spec.meshes.filter((m) => m.node !== "backdrop" && !m.anchor);
  if (product.length === 0) return null;
  const lo = (i: 0 | 1 | 2) => Math.min(...product.map((m) => m.at[i] - m.size[i] / 2));
  const hi = (i: 0 | 1 | 2) => Math.max(...product.map((m) => m.at[i] + m.size[i] / 2));
  const foot = lo(1);
  const y = foot + (cut ?? (hi(1) - foot) / 2);
  const shapes: SectionShape[] = [];
  for (const m of spec.meshes) {
    if (m.anchor || m.pending) continue;
    const scenery = m.node === "backdrop";
    if (scenery && spec.materials[m.material]?.unlit) continue;
    for (const points of cutOf(m, y)) shapes.push({ points, material: m.material, scenery });
  }

  // The pieces that move, by the way they move: one arc or one arrow for each leaf.
  const leaves = new Map<string, SceneMesh[]>();
  for (const m of product) {
    const o = m.open;
    if (!o || m.pending || (o.angle === 0 && o.slide.every((v) => v === 0))) continue;
    if (Math.abs(y - m.at[1]) > m.size[1] / 2 && m.shape !== "ring") continue;
    const key = JSON.stringify([o.pivot, o.axis, o.angle, o.slide]);
    leaves.set(key, [...(leaves.get(key) ?? []), m]);
  }
  const swings: SectionSwing[] = [];
  const slides: SectionSlide[] = [];
  for (const pieces of leaves.values()) {
    const o = pieces[0]?.open;
    if (!o) continue;
    const left = Math.min(...pieces.map((m) => m.at[0] - m.size[0] / 2));
    const right = Math.max(...pieces.map((m) => m.at[0] + m.size[0] / 2));
    const front = Math.max(...pieces.map((m) => m.at[2]));
    if (o.axis === "y" && o.angle !== 0) {
      // The far edge: the side of the leaf away from its hinges.
      const far = Math.abs(left - o.pivot[0]) > Math.abs(right - o.pivot[0]) ? left : right;
      const dx = far - o.pivot[0];
      // Drawn wide open, as on a technical drawing: the leaf from its hinge to its far edge, turned a quarter turn
      // exactly the way it opens, whatever the 3D's pose. The hinge's own depth is not the leaf's: measured from
      // the leaf's face it tilted the open line and left two equal leaves with arcs ending at different depths.
      const t = (Math.sign(o.angle) * Math.PI) / 2;
      const turned: [number, number] = [o.pivot[0] + dx * Math.cos(t), o.pivot[2] - dx * Math.sin(t)];
      // Seen from above with y towards the viewer, a positive turn about the upright axis runs clockwise.
      swings.push({
        pivot: [mm(o.pivot[0]), mm(o.pivot[2])],
        closed: [mm(far), mm(o.pivot[2])],
        open: [mm(turned[0]), mm(turned[1])],
        sweep: o.angle > 0 ? 1 : 0,
      });
    } else if (o.slide.some((v) => v !== 0)) {
      const from = (left + right) / 2;
      slides.push({ from: [mm(from), mm(front)], to: [mm(from + o.slide[0]), mm(front + o.slide[2])] });
    }
  }

  // The depth a plan gives is the frame's: the widest piece the plane cuts, not what juts out of it (a handle).
  const cutPieces = product.filter((m) => cutOf(m, y).length > 0);
  const outer = cutPieces.reduce<SceneMesh | undefined>((a, m) => (!a || m.size[0] > a.size[0] ? m : a), undefined);
  const outline = outer ? cutOf(outer, y).flat() : [];
  const depth: [number, number] = outline.length
    ? [Math.min(...outline.map((p) => p[1])), Math.max(...outline.map((p) => p[1]))]
    : [mm(lo(2)), mm(hi(2))];

  return {
    units: "mm",
    depth,
    cut: mm(y - foot),
    bounds: { min: [mm(lo(0)), mm(lo(2))], max: [mm(hi(0)), mm(hi(2))] },
    height: mm(hi(1) - foot),
    shapes,
    swings,
    slides,
  };
}
