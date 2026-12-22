/**
 * Part library of the "Serramenti" pack (ADR 0018): how each part of the window's visual block is drawn in 3D.
 * Exported as finestra.parts.json; the engine never imports it. Coordinates in mm: x across the width (centred),
 * y up from the sill, z through the wall (0 in the middle of the frame, outside towards +z).
 */
import { E, type Expr } from "../src/ast.ts";
import type { PartLibraryInput, Primitive } from "../src/scene.ts";
import { ralMaterials } from "./ral.ts";
import { aluminiumRal, windowRal, woodColors } from "./window.ts";

const r = E.ref;
const n = (v: number | string) => E.lit(v);
const { add, sub, mul, div } = E;
const half = (x: Expr) => div(x, n(2));
const box = (p: Omit<Primitive, "shape">): Primitive => ({ shape: "box", ...p });

/** The four sides of a rectangle of profile `f` thick and `d` deep, centred on x = cx, from y0 up h. */
function ring(cx: Expr, w: Expr, y0: Expr, h: Expr, f: Expr, d: Expr, z: Expr, material: Expr): Primitive[] {
  return [
    box({ size: [w, f, d], at: [cx, add(y0, half(f)), z], material }),
    box({ size: [w, f, d], at: [cx, sub(add(y0, h), half(f)), z], material }),
    box({ size: [f, sub(h, mul(f, n(2))), d], at: [sub(cx, half(sub(w, f))), add(y0, half(h)), z], material }),
    box({ size: [f, sub(h, mul(f, n(2))), d], at: [add(cx, half(sub(w, f))), add(y0, half(h)), z], material }),
  ];
}

// The opening inside the frame, and each sash's share of it.
const inner = sub(r("W"), mul(r("F"), n(2)));
const sashW = div(inner, r("N"));
const sashX = add(add(mul(half(inner), n(-1)), half(sashW)), mul(r("i"), sashW));

/**
 * The wall the window sits in, 300 mm thick, with the opening cut to the frame (Luca, 2026-12-21: "la finestra con
 * un muro"). z = 0 is the middle of the wall, the room towards -z. Scenery only: it prices nothing.
 */
function wall(material: string): Primitive[] {
  const full = add(r("W"), mul(r("SIDE"), n(2)));
  const sideX = add(half(r("W")), half(r("SIDE")));
  return [
    // Above and below the opening, the whole width.
    box({ size: [full, r("TOP"), n(300)], at: [n(0), add(r("H"), half(r("TOP"))), n(0)], material: n(material) }),
    box({
      when: E.cmp(">", r("SILL"), n(0)),
      size: [full, r("SILL"), n(300)],
      at: [n(0), mul(half(r("SILL")), n(-1)), n(0)],
      material: n(material),
    }),
    // Either side, as high as the opening and a millimetre proud on each face: where two pieces meet, one face
    // is in front, and no seam flickers between them.
    box({ size: [r("SIDE"), r("H"), n(302)], at: [mul(sideX, n(-1)), half(r("H")), n(0)], material: n(material) }),
    box({ size: [r("SIDE"), r("H"), n(302)], at: [sideX, half(r("H")), n(0)], material: n(material) }),
  ];
}

/** Seen from the room: a plastered wall, an oak floor, a skirting board, a stone sill inside and a garden outside. */
export const roomBackdrop: Primitive[] = [
  ...wall("wall_room"),
  box({
    size: [add(r("W"), mul(r("SIDE"), n(2))), n(20), n(4000)],
    at: [n(0), sub(n(-10), r("SILL")), n(-2150)],
    material: n("floor_oak"),
  }),
  // The skirting board, either side of the opening (and under it, below a window).
  box({
    size: [r("SIDE"), n(80), n(14)],
    at: [mul(add(half(r("W")), half(r("SIDE"))), n(-1)), sub(n(40), r("SILL")), n(-157)],
    material: n("skirting"),
  }),
  box({
    size: [r("SIDE"), n(80), n(14)],
    at: [add(half(r("W")), half(r("SIDE"))), sub(n(40), r("SILL")), n(-157)],
    material: n("skirting"),
  }),
  box({
    when: E.cmp(">", r("SILL"), n(0)),
    size: [r("W"), n(80), n(14)],
    at: [n(0), sub(n(40), r("SILL")), n(-157)],
    material: n("skirting"),
  }),
  // The inner sill, in stone, a little wider than the opening and out of the wall.
  box({
    when: E.cmp(">", r("SILL"), n(0)),
    size: [add(r("W"), n(80)), n(30), n(170)],
    at: [n(0), n(-15), n(-120)],
    material: n("sill_stone"),
  }),
  // The garden through the glass, out of focus, as it was photographed.
  box({
    size: [n(9000), n(4950), n(10)],
    at: [n(0), add(n(1100), mul(r("SILL"), n(-0.5))), n(3500)],
    material: n("outside"),
  }),
];

/** Seen from the street: an ochre facade, a stone plinth and sill, the pavement, and a dark room behind the glass. */
export const facadeBackdrop: Primitive[] = [
  ...wall("wall_facade"),
  box({
    size: [add(r("W"), mul(r("SIDE"), n(2))), n(20), n(4000)],
    at: [n(0), sub(n(-10), r("SILL")), n(2150)],
    material: n("ground"),
  }),
  // The plinth, 400 mm of stone at the foot of the wall, either side of the opening (and under it, below a window).
  box({
    size: [r("SIDE"), n(400), n(20)],
    at: [mul(add(half(r("W")), half(r("SIDE"))), n(-1)), sub(n(200), r("SILL")), n(160)],
    material: n("plinth"),
  }),
  box({
    size: [r("SIDE"), n(400), n(20)],
    at: [add(half(r("W")), half(r("SIDE"))), sub(n(200), r("SILL")), n(160)],
    material: n("plinth"),
  }),
  box({
    when: E.cmp(">", r("SILL"), n(0)),
    size: [r("W"), n(400), n(20)],
    at: [n(0), sub(n(200), r("SILL")), n(160)],
    material: n("plinth"),
  }),
  // The stone sill outside, under the frame and out of the wall, with a drip edge.
  box({
    when: E.cmp(">", r("SILL"), n(0)),
    size: [add(r("W"), n(100)), n(40), n(200)],
    at: [n(0), n(-20), n(110)],
    material: n("sill_stone"),
  }),
  // The room behind the glass: dark, as a window looks from outside by day.
  box({ size: [n(6000), n(4000), n(10)], at: [n(0), n(1000), n(-2500)], material: n("room_dark") }),
];

export const windowParts: PartLibraryInput = {
  schemaVersion: "parts/0",
  product: "finestra",
  units: "mm",
  vars: {
    W: [r("frame.width"), n(1200)],
    H: [r("frame.height"), n(1400)],
    D: [r("frame.depth"), n(70)],
    F: [n(68)],
    S: [n(62)],
    N: [r("sash.n"), n(1)],
    // How high the window sits above the floor: a French window (2 m or more) stands on it.
    SILL: [E.if(E.cmp(">=", r("H"), n(2000)), n(0), n(900))],
    // The wall around the opening: 2.5 m of it either side, and 1.2 m above, so it fills the view.
    SIDE: [n(2500)],
    TOP: [n(1200)],
  },
  backdrop: roomBackdrop,
  view: { yaw: 180 - 14, pitch: 6 },
  parts: {
    frame: ring(n(0), r("W"), n(0), r("H"), r("F"), r("D"), n(0), r("self.colorOutside")),
    sash: [
      ...ring(
        sashX,
        sashW,
        r("F"),
        sub(r("H"), mul(r("F"), n(2))),
        r("S"),
        sub(r("D"), n(10)),
        n(-5),
        r("frame.colorInside"),
      ),
      // The handle, inside, on the side the sash opens from.
      box({
        size: [n(30), n(150), n(40)],
        at: [
          add(
            sashX,
            E.if(
              E.cmp("==", sub(r("i"), mul(E.fn("floor", div(r("i"), n(2))), n(2))), n(0)),
              sub(half(sashW), r("S")),
              sub(r("S"), half(sashW)),
            ),
          ),
          half(r("H")),
          sub(n(-30), half(r("D"))),
        ],
        material: n("handle"),
      }),
    ],
    glazing: [
      box({
        size: [inner, sub(r("H"), mul(r("F"), n(2))), n(24)],
        at: [n(0), half(r("H")), n(0)],
        material: n("glass"),
      }),
    ],
    insect_screen: [
      box({
        size: [r("W"), r("H"), n(8)],
        at: [n(0), half(r("H")), add(half(r("D")), n(30))],
        material: n("screen"),
      }),
    ],
    threshold: [
      box({
        size: [add(r("W"), n(40)), n(20), add(r("D"), n(60))],
        at: [n(0), n(-10), n(0)],
        material: n("threshold"),
      }),
    ],
  },
  materials: {
    ...ralMaterials({ ...windowRal, ...aluminiumRal }),
    noce: { color: woodColors.noce, roughness: 0.7 },
    rovere: { color: woodColors.rovere, roughness: 0.7 },
    // "Altro RAL": the code is typed, so the part stays a neutral grey.
    ral_custom: { color: "#7A8288", roughness: 0.5, metallic: 0.2 },
    glass: { color: "#BFD9E2", roughness: 0.05, metallic: 0.1, alpha: 0.3 },
    handle: { color: "#C9CCCF", roughness: 0.3, metallic: 0.8 },
    screen: { color: "#2F3236", roughness: 0.9, alpha: 0.35 },
    threshold: { color: "#8C9196", roughness: 0.4, metallic: 0.6 },
    // Scenery, CC0 surfaces of the platform (apps/web/public/scene/textures/SOURCES.md).
    wall_room: { color: "#F3EFE8", roughness: 0.95, texture: { name: "plaster", tileMm: 1500 } },
    wall_facade: { color: "#E2C49A", roughness: 0.95, texture: { name: "plaster", tileMm: 1500 } },
    skirting: { color: "#F7F6F2", roughness: 0.5 },
    sill_stone: { color: "#E4DCCD", roughness: 0.35 },
    plinth: { color: "#B8AE9E", roughness: 0.8, texture: { name: "pavement", tileMm: 1200 } },
    floor_oak: { color: "#FFFFFF", roughness: 0.55, texture: { name: "oak_floor", tileMm: 1600 } },
    ground: { color: "#E8E4DE", roughness: 0.9, texture: { name: "pavement", tileMm: 1800 } },
    outside: { color: "#FFFFFF", unlit: true, texture: { name: "garden_view", tileMm: 8000 } },
    room_dark: { color: "#4A4642", roughness: 1 },
  },
};
