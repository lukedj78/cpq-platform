/**
 * Pergola bioclimatica PB-300, the pergola of boards G2 and G26: one product, six steps, the central post that
 * rule R-07 makes compulsory past 3.600 mm, a recess option the width rules out, and the boards' prices. It opens
 * on a pergola already standing: the measures and the choices that price it are proposed, not chosen.
 */
import { E } from "../src/ast.ts";
import type { ProductModelInput } from "../src/schema.ts";
import { pb300Drawing } from "./drawings.ts";
import { MORE_RAL, type RalCode, ralMaterials, ralOptions } from "./ral.ts";

const choices = (...xs: [string, string, string?][]) =>
  xs.map(([id, label, description]) => (description ? { id, label, description } : { id, label }));

/** PB-300's colours: RAL 9010 is the base, every other one carries the boards' 8%. */
export const pb300Ral: Record<string, RalCode> = { ral7016: "7016", ral9010: "9010", ...MORE_RAL };

const onWall = E.eq("installazione", "addossata");

export const pb300Model: ProductModelInput = {
  schemaVersion: 1,
  id: "pb_300",
  version: 1,
  label: "Pergola bioclimatica PB-300",
  modules: [
    { id: "dimensioni", label: "Dimensioni" },
    { id: "struttura", label: "Struttura" },
    { id: "copertura", label: "Copertura" },
    { id: "colore", label: "Colore" },
    { id: "accessori", label: "Accessori" },
    { id: "montaggio", label: "Montaggio" },
  ],
  attributes: [
    {
      id: "larghezza",
      label: "Larghezza",
      module: "dimensioni",
      type: "quantity",
      unit: "mm",
      integer: true,
      min: 2000,
      max: 6000,
      default: 4000,
    },
    {
      id: "profondita",
      label: "Profondità",
      module: "dimensioni",
      type: "quantity",
      unit: "mm",
      integer: true,
      min: 2000,
      max: 4500,
      default: 3500,
    },
    {
      id: "montante_centrale",
      label: "Montante centrale",
      module: "struttura",
      type: "boolean",
      required: false,
      default: false,
    },
    {
      id: "installazione",
      label: "Tipo di installazione",
      module: "struttura",
      type: "enum",
      options: choices(
        ["autoportante", "Autoportante", "4 montanti, nessun fissaggio a parete"],
        ["addossata", "Addossata", "2 montanti, fissata alla facciata"],
        ["incasso", "A incasso", "Tra due pareti esistenti"],
      ),
      default: "autoportante",
    },
    {
      id: "lamelle",
      label: "Lamelle",
      module: "copertura",
      type: "enum",
      options: choices(["orientabili", "Orientabili"], ["fisse", "Fisse"]),
      default: "orientabili",
    },
    {
      id: "colore",
      label: "Colore",
      module: "colore",
      type: "enum",
      options: ralOptions(pb300Ral),
      default: "ral7016",
    },
    { id: "led", label: "Illuminazione LED", module: "accessori", type: "boolean", required: false },
    {
      id: "montaggio",
      label: "Montaggio",
      module: "montaggio",
      type: "enum",
      options: choices(["incluso", "Montaggio incluso"], ["escluso", "Solo fornitura"]),
      default: "incluso",
    },
  ],
  formulas: [],
  constraints: [
    {
      id: "incasso_larghezza",
      label: "Larghezza a incasso",
      module: "struttura",
      severity: "hard",
      message: "A incasso arriva a 3.000 mm di larghezza",
      expr: E.implies(E.eq("installazione", "incasso"), E.cmp("<=", "larghezza", 3000)),
    },
  ],
  rules: [
    {
      id: "r_07",
      label: "Montante obbligatorio",
      module: "struttura",
      priority: 0,
      when: E.cmp(">", "larghezza", 3600),
      actions: [{ do: "require", attr: "montante_centrale", values: [true] }],
      message: "Obbligatorio oltre 3.600 mm di larghezza",
    },
  ],
  visual: {
    kind: "plan",
    units: "mm",
    nodes: [
      {
        id: "telaio",
        part: "frame",
        params: { width: E.ref("larghezza"), depth: E.ref("profondita"), color: E.ref("colore") },
      },
      // Against the facade there are only the two in front («2 montanti, fissata alla facciata»).
      { id: "p1", part: "post", when: E.not(onWall), params: { x: E.lit(0), y: E.lit(0) } },
      { id: "p2", part: "post", when: E.not(onWall), params: { x: E.ref("larghezza"), y: E.lit(0) } },
      { id: "p3", part: "post", params: { x: E.lit(0), y: E.ref("profondita") } },
      { id: "p4", part: "post", params: { x: E.ref("larghezza"), y: E.ref("profondita") } },
      {
        id: "centrale",
        part: "post",
        when: E.eq("montante_centrale", true),
        params: {
          x: E.div("larghezza", 2),
          y: E.ref("profondita"),
          accent: E.lit(true),
          label: E.lit("montante centrale · R-07"),
        },
      },
      {
        id: "lamelle",
        part: "member",
        repeat: E.fn("floor", E.div("profondita", 350)),
        params: { label: E.lit("lamelle"), size: E.lit(200) },
      },
    ],
  },
  drawing: pb300Drawing,
};

/** The boards' list prices (G2, G26): the base, the central post, the facade discount, the louvres, the colour. */
/** In mm²: the pergola's surface, and what the base price covers. */
const AREA = E.mul("larghezza", "profondita");
const BASE_AREA = 14_000_000;

export const pb300PriceList = {
  schemaVersion: 1,
  id: "listino_pb_300",
  version: 1,
  productId: "pb_300",
  currency: "EUR",
  rounding: "halfUp",
  vatBasisPoints: 2200,
  validFrom: "2026-01-01",
  sample: true,
  rules: [
    { type: "fixed", id: "base", label: "Base PB-300", amount: 618_000 },
    // The base covers the boards' 4.000 × 3.500; every square metre past it costs about what one of those does.
    {
      type: "perUnit",
      id: "superficie_oltre",
      label: "Superficie oltre 14 m²",
      when: E.cmp(">", AREA, BASE_AREA),
      quantity: E.sub(AREA, BASE_AREA),
      divisor: 1_000_000,
      amount: 44_000,
    },
    {
      type: "fixed",
      id: "montante",
      label: "Montante centrale · R-07",
      when: E.eq("montante_centrale", true),
      amount: 42_000,
    },
    { type: "fixed", id: "addossata", label: "Addossata", when: E.eq("installazione", "addossata"), amount: -34_000 },
    {
      type: "fixed",
      id: "lamelle",
      label: "Lamelle orientabili · 18 pz",
      when: E.eq("lamelle", "orientabili"),
      amount: 126_000,
    },
    {
      type: "fixed",
      id: "ral",
      label: "RAL 7016 · maggiorazione 8%",
      when: E.eq("colore", "ral7016"),
      amount: 55_200,
    },
    {
      type: "fixed",
      id: "ral_altri",
      label: "Colore RAL · maggiorazione 8%",
      when: E.in("colore", ...Object.keys(MORE_RAL)),
      amount: 55_200,
    },
  ],
};

const W = E.ref("W");
const D = E.ref("D");
const H = E.ref("H");
const half = (x: ReturnType<typeof E.ref>) => E.div(x, 2);
const box = (size: unknown[], at: unknown[], extra: Record<string, unknown> = {}) => ({
  shape: "box",
  size,
  at,
  material: E.ref("telaio.color"),
  ...extra,
});

/** How the 3D view draws PB-300 (board G26): the frame on its posts, the louvres across it. */
export const pb300Parts = {
  schemaVersion: "parts/0",
  product: "pb_300",
  units: "mm",
  vars: { W: [E.ref("telaio.width")], D: [E.ref("telaio.depth")], H: [E.lit(2500)] },
  parts: {
    post: [
      box(
        [E.lit(120), H, E.lit(120)],
        [
          E.mul(E.sub("self.x", half(W)), E.div(E.sub(W, 120), W)),
          half(H),
          E.add(E.mul("self.y", E.div(E.sub(D, 120), D)), 60),
        ],
      ),
    ],
    frame: [
      box([W, E.lit(180), E.lit(120)], [E.lit(0), E.sub(H, 90), E.lit(60)]),
      box([W, E.lit(180), E.lit(120)], [E.lit(0), E.sub(H, 90), E.sub(D, 60)]),
      box([E.lit(120), E.lit(180), D], [E.sub(half(W), 60), E.sub(H, 90), half(D)]),
      box([E.lit(120), E.lit(180), D], [E.sub(E.lit(60), half(W)), E.sub(H, 90), half(D)]),
    ],
    member: [
      box([E.sub(W, 240), E.lit(25), E.lit(170)], [E.lit(0), E.sub(H, 70), E.mul(E.add("i", 0.5), E.div(D, "n"))], {
        rot: [E.lit(-20), E.lit(0), E.lit(0)],
      }),
    ],
  },
  materials: ralMaterials(pb300Ral),
};
