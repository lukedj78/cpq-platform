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
  },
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
  },
};
