/**
 * Part library of the "Tende e pergole" pack (ADR 0018): how each part of the model's visual block
 * is drawn in 3D. Written with the engine's expression builders, exported as tenda_pergola.parts.json. The
 * engine never imports it. Coordinates in mm: x across the width (centred), y up, z from
 * the wall (0) out to the front. Refs: `self.<param>`, `i`/`n` (instance index and count),
 * `j` (index of a primitive's own repeat), `<node>.<param>`, `<node>.n`, `<node>.present`,
 * and the library's vars.
 */
import { E, type Expr } from "../src/ast.ts";
import type { PartLibraryInput, Primitive } from "../src/scene.ts";

const r = E.ref;
const n = (v: number | string) => E.lit(v);
const add = E.add,
  sub = E.sub,
  mul = E.mul,
  div = E.div;
const half = (x: Expr) => div(x, n(2));

// Awning slope: 15° (tan 0.268, cos 0.966).
const drop = mul(r("P"), n(0.268));
const slopeLen = div(r("P"), n(0.966));

// Post column/row: front posts first (row 0), then the back ones when the pergola stands alone.
const row = E.fn("floor", div(r("i"), add(r("B"), n(1))));
const col = sub(r("i"), mul(row, add(r("B"), n(1))));
const bayX = (k: Expr) => add(add(mul(half(r("W")), n(-1)), half(r("S"))), mul(k, div(sub(r("W"), r("S")), r("B"))));

const box = (p: Omit<Primitive, "shape">): Primitive => ({ shape: "box", ...p });

export const pergolaParts: PartLibraryInput = {
  schemaVersion: "parts/0",
  product: "tenda_pergola",
  units: "mm",
  vars: {
    W: [r("front_beam.length"), r("cassette.length"), r("fabric.width")],
    P: [r("side_beam.length"), r("fabric.projection"), r("arm.length")],
    H: [r("post.height"), n(2600)],
    B: [sub(r("side_beam.n"), n(1)), n(1)],
    S: [r("post.section"), n(0)],
    beamH: [n(180)],
  },
  backdrop: [
    // The wall the product leans on: awnings, and pergolas with posts only at the front.
    box({
      when: E.or(r("cassette.present"), E.cmp("==", r("post.n"), r("side_beam.n"))),
      size: [add(r("W"), n(2400)), add(r("H"), n(900)), n(200)],
      at: [n(0), half(add(r("H"), n(900))), n(-100)],
      material: E.lit("wall"),
    }),
  ],
  parts: {
    post: [
      box({
        size: [r("S"), r("H"), r("S")],
        at: [bayX(col), half(r("H")), sub(sub(r("P"), half(r("S"))), mul(row, sub(r("P"), r("S"))))],
        material: r("self.color"),
      }),
    ],
    // The post in the middle of the front, for a span the beam can't take alone.
    centre_post: [
      box({
        size: [r("self.section"), r("self.height"), r("self.section")],
        at: [n(0), half(r("self.height")), sub(r("P"), half(r("self.section")))],
        material: r("self.color"),
      }),
    ],
    beam: [
      // front beam (no index) across the width; side beams (indexed) from the wall to the front.
      box({
        when: E.cmp("==", r("n"), n(1)),
        size: [r("self.length"), r("beamH"), r("S")],
        at: [n(0), add(r("H"), half(r("beamH"))), sub(r("P"), half(r("S")))],
        material: r("self.color"),
      }),
      box({
        when: E.cmp(">", r("n"), n(1)),
        size: [mul(r("S"), n(0.8)), r("beamH"), r("self.length")],
        at: [bayX(r("i")), add(r("H"), half(r("beamH"))), half(r("self.length"))],
        material: r("self.color"),
      }),
    ],
    louvre: [
      box({
        repeat: r("B"),
        size: [sub(div(sub(r("W"), r("S")), r("B")), mul(r("S"), n(0.8))), n(28), mul(r("self.width"), n(0.92))],
        at: [bayX(add(r("j"), n(0.5))), add(r("H"), n(110)), mul(add(r("i"), n(0.5)), div(r("P"), r("n")))],
        rot: [n(-25), n(0), n(0)],
        material: r("self.color"),
      }),
    ],
    cassette: [
      box({
        size: [r("self.length"), n(170), n(230)],
        at: [n(0), add(r("H"), n(40)), n(115)],
        material: r("self.color"),
      }),
    ],
    folding_arm: [
      box({
        size: [n(60), n(45), mul(slopeLen, n(0.98))],
        at: [
          add(
            add(mul(half(r("W")), n(-1)), n(180)),
            mul(r("i"), div(sub(r("W"), n(360)), E.fn("max", sub(r("n"), n(1)), n(1)))),
          ),
          sub(sub(r("H"), half(drop)), n(70)),
          half(r("P")),
        ],
        rot: [n(15), n(0), n(0)],
        material: r("self.color"),
      }),
    ],
    fabric: [
      // Pergola: a taut cover between the beams, just under their top.
      box({
        when: E.cmp("==", r("self.style"), n("pergola_tenda")),
        size: [sub(r("W"), r("S")), n(10), sub(r("P"), r("S"))],
        at: [n(0), add(r("H"), sub(r("beamH"), n(30))), half(r("P"))],
        material: r("self.color"),
      }),
      // Awnings: a sloped cloth from the cassette to the front bar, with its valance.
      box({
        when: E.in("self.style", "tenda_bracci", "tenda_cappottina"),
        size: [sub(r("W"), n(160)), n(8), slopeLen],
        at: [n(0), sub(r("H"), half(drop)), half(r("P"))],
        rot: [n(15), n(0), n(0)],
        material: r("self.color"),
      }),
      box({
        when: E.in("self.style", "tenda_bracci", "tenda_cappottina"),
        size: [sub(r("W"), n(160)), n(260), n(8)],
        at: [n(0), sub(sub(r("H"), drop), n(150)), add(r("P"), n(40))],
        material: r("self.color"),
      }),
      box({
        when: E.in("self.style", "tenda_bracci", "tenda_cappottina"),
        size: [sub(r("W"), n(120)), n(70), n(90)],
        at: [n(0), sub(r("H"), drop), r("P")],
        material: r("cassette.color"),
      }),
    ],
    motor: [
      {
        shape: "cylinder",
        size: [n(60), n(520), n(60)],
        at: [
          sub(half(r("W")), n(400)),
          add(r("H"), n(40)),
          E.if(r("cassette.present"), n(115), sub(r("P"), half(r("S")))),
        ],
        rot: [n(0), n(0), n(90)],
        material: E.lit("motor"),
      },
      box({
        when: r("self.windSensor"),
        size: [n(90), n(90), n(60)],
        at: [
          sub(half(r("W")), n(150)),
          add(add(r("H"), r("beamH")), n(80)),
          E.if(r("cassette.present"), n(60), sub(r("P"), half(r("S")))),
        ],
        material: E.lit("motor"),
      }),
    ],
    led_strip: [
      box({
        when: E.has("self.sides", "frontale"),
        size: [sub(r("W"), mul(r("S"), n(2))), n(12), n(24)],
        at: [n(0), sub(r("H"), n(8)), sub(r("P"), half(r("S")))],
        material: E.if(E.cmp("==", r("self.type"), n("rgb")), n("led_rgb"), n("led_warm")),
      }),
      box({
        when: E.has("self.sides", "laterale_sx"),
        size: [n(24), n(12), sub(r("P"), r("S"))],
        at: [add(mul(half(r("W")), n(-1)), half(r("S"))), sub(r("H"), n(8)), half(r("P"))],
        material: E.if(E.cmp("==", r("self.type"), n("rgb")), n("led_rgb"), n("led_warm")),
      }),
      box({
        when: E.has("self.sides", "laterale_dx"),
        size: [n(24), n(12), sub(r("P"), r("S"))],
        at: [sub(half(r("W")), half(r("S"))), sub(r("H"), n(8)), half(r("P"))],
        material: E.if(E.cmp("==", r("self.type"), n("rgb")), n("led_rgb"), n("led_warm")),
      }),
    ],
    side_closure: [
      box({
        when: E.has("self.sides", "frontale"),
        size: [sub(r("W"), r("S")), r("H"), n(12)],
        at: [n(0), half(r("H")), sub(r("P"), half(r("S")))],
        material: r("self.type"),
      }),
      box({
        when: E.has("self.sides", "sinistra"),
        size: [n(12), r("H"), sub(r("P"), r("S"))],
        at: [add(mul(half(r("W")), n(-1)), half(r("S"))), half(r("H")), half(r("P"))],
        material: r("self.type"),
      }),
      box({
        when: E.has("self.sides", "destra"),
        size: [n(12), r("H"), sub(r("P"), r("S"))],
        at: [sub(half(r("W")), half(r("S"))), half(r("H")), half(r("P"))],
        material: r("self.type"),
      }),
    ],
  },
  materials: {
    bianco_9010: { color: "#ECE8DD", roughness: 0.5, metallic: 0.15 },
    avorio_1013: { color: "#E0D5BC", roughness: 0.5, metallic: 0.15 },
    grigio_7016: { color: "#3A4044", roughness: 0.45, metallic: 0.3 },
    corten: { color: "#7B3D22", roughness: 0.85, metallic: 0.2 },
    ecru: { color: "#E7DDC4", roughness: 0.9 },
    grigio: { color: "#8F9497", roughness: 0.9 },
    antracite: { color: "#35383C", roughness: 0.9 },
    rigato_blu: { color: "#2D4B7A", roughness: 0.9, stripes: { color: "#ECE6D8", everyMm: 240 } },
    zip_screen: { color: "#2F3236", roughness: 0.9, alpha: 0.6 },
    vetrate_scorrevoli: { color: "#CFE2E8", roughness: 0.05, metallic: 0.1, alpha: 0.22 },
    led_warm: { color: "#FFE3A8", emissive: true },
    led_rgb: { color: "#B58BFF", emissive: true },
    motor: { color: "#6B7076", roughness: 0.5, metallic: 0.4 },
    wall: { color: "#DCD6CC", roughness: 1 },
  },
};
