/**
 * Part library of the "Serramenti" pack (ADR 0018): how each part of the window's visual block is drawn in 3D.
 * Exported as finestra.parts.json; the engine never imports it. Coordinates in mm: x across the width (centred),
 * y up from the sill, z through the wall (0 in the middle of the frame, outside towards +z).
 */
import { E, type Expr } from "../src/ast.ts";
import type { PartLibraryInput, Primitive } from "../src/scene.ts";
import { ralMaterials } from "./ral.ts";
import { aluminiumRal, hardwareFinishes, windowRal, woodColors } from "./window.ts";

const r = E.ref;
const n = (v: number | string) => E.lit(v);
const { add, sub, mul, div } = E;
const half = (x: Expr) => div(x, n(2));
const box = (p: Omit<Primitive, "shape">): Primitive => ({ shape: "box", ...p });

type Pt = [Expr, Expr];
const pt = (u: Expr | number, z: Expr | number): Pt => [
  typeof u === "number" ? n(u) : u,
  typeof z === "number" ? n(z) : z,
];
const ring = (p: Omit<Primitive, "shape">): Primitive => ({ shape: "ring", ...p });

// The profiles, in mm, by material (Luca, 2026-12-21: "il dettaglio delle finestre è pessimo"). Seen from the room:
// the frame (FF wide), the sash in front of it by 7 mm and over it by 8 (SF wide), then the glazing bead, a dark
// gasket and the glass, with the spacer bar showing between the panes. Aluminium is slimmer, wood broader.
const FF = r("FF");
const SF = r("SF");
// The frame's room face, the sash's (7 mm proud) and the glass's, behind the bead.
const zFrame = mul(half(r("D")), n(-1));
const zSash = sub(zFrame, n(7));

/** The frame's section: [inset from the outer edge, z], rounded on the room face, with the stop the sash closes on. */
const frameSection: Pt[] = [
  pt(0, add(zFrame, n(3))),
  pt(3, zFrame),
  pt(sub(FF, n(3)), zFrame),
  pt(FF, add(zFrame, n(3))),
  pt(FF, sub(half(r("D")), n(24))),
  pt(add(FF, n(12)), sub(half(r("D")), n(24))),
  pt(add(FF, n(12)), sub(half(r("D")), n(3))),
  pt(add(FF, n(9)), half(r("D"))),
  pt(3, half(r("D"))),
  pt(0, sub(half(r("D")), n(3))),
];

/** The sash's section: a lip over the frame, a bevel towards the glass, the step behind the frame's stop. */
const sashSection: Pt[] = [
  pt(0, add(zSash, n(2))),
  pt(2, zSash),
  pt(sub(SF, n(12)), zSash),
  pt(sub(SF, n(6)), add(zSash, n(3))),
  pt(sub(SF, n(4)), add(zSash, n(8))),
  pt(sub(SF, n(4)), sub(half(r("D")), n(2))),
  pt(20, sub(half(r("D")), n(2))),
  pt(20, sub(half(r("D")), n(25))),
  pt(8, sub(half(r("D")), n(25))),
  pt(8, zFrame),
  pt(0, zFrame),
];

/**
 * The glass in an opening `w` × `h` centred on (cx, cy), whose room face is at z0: a sloped glazing bead, a dark gasket,
 * the panes (glazing.panes of them, 4 mm each, 18 mm apart) running 12 mm under the profile, and the spacer bars.
 */
function glazed(when: Expr, cx: Expr, cy: Expr, w: Expr, h: Expr, z0: Expr, dz: Expr = n(0)): Primitive[] {
  const zg = add(z0, n(24));
  const panes = [r("glazing.panes"), n(2)];
  return [
    ring({
      when,
      size: [w, h, n(18)],
      at: [cx, cy, dz],
      section: [pt(0, add(z0, n(6))), pt(14, add(z0, n(6))), pt(20, add(z0, n(16))), pt(20, zg), pt(0, zg)],
      material: r("frame.colorInside"),
    }),
    ring({
      when,
      size: [sub(w, n(40)), sub(h, n(40)), n(4)],
      at: [cx, cy, dz],
      section: [pt(0, sub(zg, n(4))), pt(2, sub(zg, n(3))), pt(3, zg), pt(0, zg)],
      material: n("gasket"),
    }),
    box({
      when,
      repeat: E.fn("max", panes[0]!, n(1)),
      size: [add(w, n(24)), add(h, n(24)), n(4)],
      at: [cx, cy, add(add(add(zg, n(2)), mul(r("j"), n(18))), dz)],
      material: n("glass"),
    }),
    ring({
      when,
      repeat: sub(E.fn("max", panes[0]!, n(1)), n(1)),
      size: [w, h, n(14)],
      at: [cx, cy, add(mul(r("j"), n(18)), dz)],
      section: [pt(0, add(zg, n(4))), pt(29, add(zg, n(4))), pt(29, add(zg, n(18))), pt(0, add(zg, n(18)))],
      material: n("spacer"),
    }),
  ];
}

// Each sash: the opening inside the frame, 8 mm more on each side, shared between the sashes.
const band = add(sub(r("W"), mul(FF, n(2))), n(16));
const even = E.cmp("==", sub(r("i"), mul(E.fn("floor", div(r("i"), n(2))), n(2))), n(0));
// How the sash opens (sash.opening): a sliding sash runs on its own track, the outer one 22 mm out, the inner one
// 22 mm in, and each is 30 mm wider to overlap the other in the middle; a tilting one (vasistas) hinges at the bottom.
const slide = E.cmp("==", r("self.opening"), n("scorrevole"));
const tilt = E.cmp("==", r("self.opening"), n("ribalta"));
const dz = E.if(slide, E.if(even, n(22), n(-22)), n(0));
const sashW = add(div(band, r("N")), E.if(slide, n(30), n(0)));
const sashH = add(sub(r("H"), mul(FF, n(2))), n(16));
const sashX = add(
  add(add(mul(half(band), n(-1)), half(div(band, r("N")))), mul(r("i"), div(band, r("N")))),
  E.if(slide, E.if(even, n(15), n(-15)), n(0)),
);
const lead = sub(SF, n(4));
const main = E.cmp("==", r("i"), sub(r("N"), n(1)));
const sideHung = E.and(E.not(slide), E.not(tilt));
// Even sashes hinge on their left (-x) and open from the right, odd ones the other way round.
const hingeX = add(sashX, E.if(even, mul(half(sashW), n(-1)), half(sashW)));
// The handle: on the top rail of a tilting sash, lever sideways; on the meeting stile of two sashes (on the cover
// strip, or on the inner sliding sash); in the middle of the stile on one sash.
const handleX = E.if(
  tilt,
  sashX,
  E.if(
    E.cmp(">=", r("N"), n(2)),
    E.if(slide, add(sub(sashX, half(sashW)), half(lead)), sub(sashX, half(sashW))),
    add(sashX, E.if(even, sub(half(sashW), half(lead)), sub(half(lead), half(sashW)))),
  ),
);
const handleY = E.if(tilt, sub(add(half(r("H")), half(sashH)), half(lead)), half(r("H")));
const handleZ = add(sub(zSash, E.if(E.and(E.cmp(">=", r("N"), n(2)), sideHung), n(6), n(0))), dz);
const handleTurn = E.if(tilt, n(90), n(0));
// Shown open: a side-hung sash swings 75° into the room on its hinges, a tilting one leans in 12° from the bottom,
// the inner sliding one runs over the outer.
const swing: NonNullable<Primitive["open"]> = {
  pivot: [E.if(tilt, sashX, hingeX), E.if(tilt, sub(FF, n(8)), n(0)), sub(zFrame, n(5))],
  axis: E.if(tilt, n("x"), n("y")),
  angle: E.if(slide, n(0), E.if(tilt, n(-12), E.if(even, n(75), n(-75)))),
  slide: [E.if(E.and(slide, main), mul(sub(sashW, n(90)), n(-1)), n(0)), n(0), n(0)],
};
const opens = (p: Primitive): Primitive => ({ ...p, open: swing });

const hasHandle = E.and(main, E.not(E.cmp("==", r("self.handle"), n("nessuna"))));

/** The material of the hardware's finish (sash.finish), silver when there is none. */
const finish = (piece: "" | "_cover"): Expr =>
  Object.keys(hardwareFinishes)
    .filter((id) => id !== "argento")
    .reduce<Expr>(
      (other, id) => E.if(E.cmp("==", r("self.finish"), n(id)), n(`hw_${id}${piece}`), other),
      n(`hw_argento${piece}`),
    );

/**
 * A window handle as the catalogues draw it (a Secustik-style handle, 2026-12-22): a rosette 30 x 78 x 12.5 mm with
 * its front edge bevelled, the round collar the lever turns in, a turned neck, and the lever, 125 mm, tapering and
 * bowed a little towards the room at the grip, its ends rounded. In the finish chosen for the hardware.
 */
function handle(hx: Expr, hy: Expr, z: Expr, turn: Expr): Primitive[] {
  // A rectangle with round corners of radius c, four points to a corner.
  const rounded = (w: number, h: number, c: number): Pt[] =>
    [
      [w / 2 - c, -h / 2 + c, -90],
      [w / 2 - c, h / 2 - c, 0],
      [-w / 2 + c, h / 2 - c, 90],
      [-w / 2 + c, -h / 2 + c, 180],
    ].flatMap(([x, y, from]) =>
      [0, 22.5, 45, 67.5, 90].map((a) => {
        const t = ((from! + a) * Math.PI) / 180;
        return pt(Math.round((x! + c * Math.cos(t)) * 10) / 10, Math.round((y! + c * Math.sin(t)) * 10) / 10);
      }),
    );
  const ROSETTE = 12.5;
  const NECK = 18;
  const lever = sub(z, n(ROSETTE + NECK));
  const keyed = E.and(hasHandle, E.cmp("==", r("self.handle"), n("chiave")));
  return [
    {
      shape: "sweep",
      when: hasHandle,
      tag: "handle",
      size: [n(30), n(78), n(ROSETTE)],
      at: [hx, hy, z],
      rot: [n(0), n(0), turn],
      section: rounded(30, 78, 14),
      path: [
        [n(0), n(0), n(0)],
        [n(0), n(0), n(-8)],
        [n(0), n(0), n(-10.5)],
        [n(0), n(0), n(-12)],
        [n(0), n(0), n(-ROSETTE)],
      ],
      // Straight sides, then the front edge rounding over onto the face.
      pathScale: [n(1), n(1), n(0.98), n(0.93), n(0.86)],
      material: finish(""),
    },
    // The collar the lever turns in, and the neck out of it.
    {
      shape: "lathe",
      when: hasHandle,
      tag: "handle",
      size: [n(27), n(NECK), n(27)],
      at: [hx, add(hy, n(12)), sub(z, n(ROSETTE))],
      rot: [n(-90), n(0), turn],
      // A low dome over the rosette that flows into the neck, as on the catalogue handles: no visible step.
      section: [
        pt(0, -0.5),
        pt(14, -0.5),
        pt(13.8, 1.5),
        pt(13, 3.5),
        pt(11.6, 5.5),
        pt(10.4, 7.5),
        pt(9.8, 10),
        pt(9.8, 13),
        pt(10.4, 16),
        pt(10.8, NECK),
        pt(0, NECK),
      ],
      material: finish(""),
    },
    {
      shape: "sweep",
      when: hasHandle,
      tag: "handle",
      size: [n(21), n(140), n(30)],
      at: [hx, add(hy, n(12)), lever],
      rot: [n(0), n(0), turn],
      section: rounded(22, 12.5, 6),
      // From a rounded head over the neck, down the sash, bowing a little into the room at the grip.
      path: [
        [n(0), n(11), n(0)],
        [n(0), n(9.5), n(0)],
        [n(0), n(6), n(0)],
        [n(0), n(0), n(0)],
        [n(0), n(-30), n(-0.6)],
        [n(0), n(-60), n(-1.8)],
        [n(0), n(-85), n(-3.6)],
        [n(0), n(-104), n(-6)],
        [n(0), n(-116), n(-8)],
        [n(0), n(-121), n(-9)],
        [n(0), n(-124), n(-9.5)],
        [n(0), n(-126), n(-9.8)],
      ],
      pathScale: [n(0.4), n(0.8), n(0.96), n(1), n(0.92), n(0.86), n(0.84), n(0.86), n(0.86), n(0.74), n(0.5), n(0.2)],
      material: finish(""),
    },
    // A handle with a key: the lock's cylinder in the rosette under the collar, and its keyway.
    {
      shape: "lathe",
      when: keyed,
      tag: "handle",
      size: [n(13), n(2.5), n(13)],
      at: [hx, sub(hy, mul(n(24), E.if(tilt, n(0), n(1)))), sub(z, n(ROSETTE))],
      rot: [n(-90), n(0), n(0)],
      section: [pt(0, -0.5), pt(6.5, -0.5), pt(6.5, 1.2), pt(5.6, 2), pt(0, 2)],
      material: finish(""),
    },
    box({
      when: keyed,
      tag: "handle",
      size: [n(1.6), n(7), n(0.6)],
      at: [hx, sub(hy, mul(n(24), E.if(tilt, n(0), n(1)))), sub(z, n(ROSETTE + 2))],
      material: n("gasket"),
    }),
  ];
}

/**
 * A tilt-and-turn hinge as it is seen from the room (Roto, Maco, AGB: 2026-12-22): the hardware itself is hidden
 * under two covers, rounded at the front and at their ends, the short one on the frame and the long one on the sash
 * above it, a hair of shadow between them. Lying down on a tilting sash's bottom rail.
 */
function hinge(when: Expr, x: Expr, y: Expr, turn: Expr = n(0)): Primitive[] {
  const z = sub(zFrame, n(7));
  // A D-shaped section, 20 x 16 mm: flat against the window, rounded towards the room; four points to a corner.
  const section: [number, number][] = [
    [7, -9, -90, 1],
    [7, 3, 0, 6],
    [-7, 3, 90, 6],
    [-7, -9, 180, 1],
  ].flatMap(([cx, cy, from, c]) =>
    [0, 30, 60, 90].map((a): [number, number] => {
      const t = ((from! + a) * Math.PI) / 180;
      return [Math.round((cx! + c! * Math.cos(t)) * 10) / 10, Math.round((cy! + c! * Math.sin(t)) * 10) / 10];
    }),
  );
  const cover = section.map(([u, v]) => pt(u, v));
  const piece = (from: number, to: number): Primitive => ({
    shape: "sweep",
    when,
    tag: "hinge",
    rot: [n(0), n(0), turn],
    size: [n(20), n(to - from), n(16)],
    at: [x, y, z],
    section: cover,
    path: [from, from + 1.2, from + 3, to - 3, to - 1.2, to].map((v) => [n(0), n(v), n(0)] as [Expr, Expr, Expr]),
    // The ends rounded over, as moulded covers are.
    pathScale: [n(0.82), n(0.95), n(1), n(1), n(0.95), n(0.82)],
    material: finish("_cover"),
  });
  return [
    piece(0, 38),
    {
      shape: "sweep",
      when,
      tag: "hinge",
      rot: [n(0), n(0), turn],
      size: [n(16), n(1.5), n(12)],
      at: [x, y, z],
      section: section.map(([u, v]) => pt(Math.round(u * 8.5) / 10, Math.round(v * 8.5) / 10)),
      path: [
        [n(0), n(38), n(0)],
        [n(0), n(39.5), n(0)],
      ],
      material: n("gasket"),
    },
    piece(39.5, 112),
  ];
}

/**
 * The wall the window sits in, 300 mm thick, with the opening cut to the frame (Luca, 2026-12-21: "la finestra con
 * un muro"). z = 0 is the middle of the wall, the room towards -z. Scenery only: it prices nothing.
 */
function wall(material: string): Primitive[] {
  const full = add(r("W"), mul(r("SIDE"), n(2)));
  const sideX = add(half(r("W")), half(r("SIDE")));
  return [
    // Above and below the opening, the whole width.
    box({
      size: [full, r("TOP"), n(300)],
      at: [n(0), add(r("H"), half(r("TOP"))), n(0)],
      material: n(material),
      shadow: true,
    }),
    box({
      when: E.cmp(">", r("SILL"), n(0)),
      size: [full, r("SILL"), n(300)],
      at: [n(0), mul(half(r("SILL")), n(-1)), n(0)],
      material: n(material),
      shadow: true,
    }),
    // Either side, as high as the opening and a millimetre proud on each face: where two pieces meet, one face
    // is in front, and no seam flickers between them.
    box({
      size: [r("SIDE"), r("H"), n(302)],
      at: [mul(sideX, n(-1)), half(r("H")), n(0)],
      material: n(material),
      shadow: true,
    }),
    box({ size: [r("SIDE"), r("H"), n(302)], at: [sideX, half(r("H")), n(0)], material: n(material), shadow: true }),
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
    shadow: true,
  }),
  // The garden through the glass, out of focus, as it was photographed.
  box({
    // Wide and tall enough to fill the glass from every view the room allows, at an angle or from up high.
    size: [n(14000), n(7700), n(10)],
    at: [n(0), add(n(600), mul(r("SILL"), n(-0.5))), n(3500)],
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
    // Visible width of frame and sash on the room side.
    FF: [
      E.if(
        E.cmp("==", r("frame.material"), n("alluminio")),
        n(40),
        E.if(E.in("frame.material", "legno", "legno_alluminio"), n(56), n(48)),
      ),
    ],
    SF: [
      E.if(
        E.cmp("==", r("frame.material"), n("alluminio")),
        n(58),
        E.if(E.in("frame.material", "legno", "legno_alluminio"), n(80), n(70)),
      ),
    ],
    N: [r("sash.n"), n(1)],
    // How high the window sits above the floor: a French window (2 m or more) stands on it.
    SILL: [E.if(E.cmp(">=", r("H"), n(2000)), n(0), n(900))],
    // The wall around the opening: 2.5 m of it either side, and 1.2 m above, so it fills the view.
    SIDE: [n(4000)],
    TOP: [n(1200)],
  },
  backdrop: roomBackdrop,
  view: { yaw: 180 - 14, pitch: 6, zoom: 1.3 },
  // While a choice is made, the view comes close to what it is about (Luca, 2026-12-21: "quando stiamo configurando
  // la cerniera lo zoom sia automatico sulla cerniera stessa").
  focus: {
    maniglia: ["handle"],
    colore_ferramenta: ["handle"],
    soglia_ribassata: ["threshold"],
    zanzariera: ["insect_screen"],
    zanzariera_tipo: ["insect_screen"],
    zanzariera_colore: ["insect_screen"],
    vetro: ["glass_edge"],
    materiale: ["hinge_detail"],
    profilo: ["profile_corner"],
  },
  parts: {
    frame: [
      // Where the view comes for the profile (a bottom corner) and for the glass (its edge, with bead and spacer).
      box({
        anchor: true,
        tag: "profile_corner",
        size: [n(300), n(300), n(120)],
        at: [sub(half(r("W")), n(110)), n(110), zFrame],
        material: r("self.colorInside"),
      }),
      box({
        anchor: true,
        tag: "glass_edge",
        size: [n(240), n(240), n(120)],
        at: [sub(add(mul(half(r("W")), n(-1)), add(FF, SF)), n(-90)), add(add(FF, SF), n(60)), zFrame],
        material: r("self.colorInside"),
      }),
      ring({
        size: [r("W"), r("H"), r("D")],
        at: [n(0), half(r("H")), n(0)],
        section: frameSection,
        material: r("self.colorInside"),
      }),
    ],
    sash: [
      ring({
        size: [sashW, sashH, add(r("D"), n(7))],
        at: [sashX, half(r("H")), dz],
        section: sashSection,
        material: r("frame.colorInside"),
      }),
      ...glazed(
        E.lit(true),
        sashX,
        half(r("H")),
        sub(sashW, mul(lead, n(2))),
        sub(sashH, mul(lead, n(2))),
        add(zSash, n(2)),
        dz,
      ),
      // Where the view comes for the hinges: the lower one of the main sash.
      box({
        when: E.and(main, sideHung),
        anchor: true,
        tag: "hinge_detail",
        size: [n(130), n(130), n(60)],
        at: [hingeX, add(r("FF"), n(112)), zFrame],
        material: r("frame.colorInside"),
      }),
      ...hinge(sideHung, hingeX, add(add(r("FF"), n(-8)), n(70))),
      ...hinge(sideHung, hingeX, sub(sub(r("H"), r("FF")), n(170))),
      // A tilting sash hinges along its bottom rail, the barrels lying down.
      ...hinge(tilt, add(sub(sashX, half(sashW)), n(160)), add(sub(r("FF"), n(8)), n(8)), n(-90)),
      ...hinge(tilt, sub(add(sashX, half(sashW)), n(90)), add(sub(r("FF"), n(8)), n(8)), n(-90)),
      // The cover strip over the joint of a two-sash window, on the main sash.
      box({
        when: E.and(main, E.cmp(">=", r("N"), n(2)), sideHung),
        size: [n(44), sub(sashH, n(30)), n(6)],
        at: [sub(sashX, half(sashW)), half(r("H")), sub(zSash, n(3))],
        material: r("frame.colorInside"),
      }),
      ...handle(handleX, handleY, handleZ, handleTurn),
    ].map(opens),
    // A fixed light has no sash: the glass sits in the frame.
    glazing: glazed(
      E.not(r("sash.present")),
      n(0),
      half(r("H")),
      sub(r("W"), mul(FF, n(2))),
      sub(r("H"), mul(FF, n(2))),
      add(zFrame, n(2)),
    ),
    insect_screen: [
      box({
        tag: "insect_screen",
        size: [r("W"), r("H"), n(8)],
        at: [n(0), half(r("H")), add(half(r("D")), n(30))],
        material: n("screen"),
      }),
    ],
    threshold: [
      // Where the view comes for the threshold: one end of it.
      box({
        anchor: true,
        tag: "threshold",
        size: [n(400), n(300), n(160)],
        at: [sub(half(r("W")), n(160)), n(60), n(0)],
        material: n("threshold"),
      }),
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
    glass: { color: "#D4E6EC", roughness: 0.03, metallic: 0.15, alpha: 0.16 },
    // Handle and hinge covers, the covers a little duller. No environment map in the scene: past 0.45 metal turns black.
    ...Object.fromEntries(
      Object.entries(hardwareFinishes).flatMap(([id, { color, roughness, metallic }]) => [
        [`hw_${id}`, { color, roughness, metallic }],
        [`hw_${id}_cover`, { color, roughness: Math.round((roughness + 0.06) * 100) / 100, metallic }],
      ]),
    ),
    gasket: { color: "#232425", roughness: 0.75 },
    spacer: { color: "#8E9398", roughness: 0.4, metallic: 0.6 },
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
