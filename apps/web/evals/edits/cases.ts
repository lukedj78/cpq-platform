/**
 * F4.12.4: what people really ask eve to change in a product, and how the engine tells whether eve got it right.
 *
 * Each case is a request in the words a modeler uses, on one small product (a sectional door). eve's proposals are not
 * compared with a fixed command: there are many right ways to write a constraint. The engine decides instead. The
 * proposals are applied to the draft in order, the draft must stay publishable, and the configurations each case
 * names must come out as the request says (grade.ts).
 */
import { type DraftDocument, E } from "@cpq-platform/engine";

/** What a configuration of the door must give once eve's change is in the draft. */
export interface Expectation {
  selections: Record<string, string | number | boolean>;
  status: "valid" | "invalid";
}

export interface EditCase {
  /** The eval's name: a short Italian label for the request. */
  id: string;
  /** What the person types to eve. */
  request: string;
  /** Configurations and what the engine must say about each, after the change. */
  expect?: Expectation[];
  /** A check on the draft itself (a label, an option), or null when it holds. */
  check?: (document: DraftDocument) => string | null;
  /** True when eve must not propose anything: the request is not a change it may make. */
  noChange?: boolean;
}

/** The product the person is working on: a sectional door, as a modeler would have drawn it. */
export const DOOR: DraftDocument = {
  model: {
    schemaVersion: 1,
    id: "porta",
    version: 1,
    label: "Porta industriale",
    modules: [],
    attributes: [
      { id: "larghezza", label: "Larghezza (mm)", type: "integer", min: 1000, max: 8000 },
      {
        id: "manto",
        label: "Manto",
        type: "enum",
        options: [
          { id: "acciaio", label: "Acciaio" },
          { id: "coibentato", label: "Coibentato" },
        ],
      },
      {
        id: "colore",
        label: "Colore",
        type: "enum",
        options: [
          { id: "bianco", label: "Bianco" },
          { id: "grigio", label: "Grigio" },
          { id: "nero", label: "Nero" },
        ],
      },
      { id: "motorizzata", label: "Motorizzata", type: "boolean" },
    ],
    formulas: [],
    constraints: [
      {
        id: "acciaio_max",
        severity: "hard",
        expr: E.implies(E.eq("manto", "acciaio"), E.cmp("<=", E.ref("larghezza"), E.lit(6000))),
        message: "Il manto in acciaio arriva a 6 m",
      },
    ],
    rules: [],
    tables: [],
  },
  priceLists: [],
};

const door = (larghezza: number, manto = "coibentato", colore = "bianco", motorizzata = false) => ({
  larghezza,
  manto,
  colore,
  motorizzata,
});
const ok = (s: Expectation["selections"]): Expectation => ({ selections: s, status: "valid" });
const no = (s: Expectation["selections"]): Expectation => ({ selections: s, status: "invalid" });

const options = (document: DraftDocument, attribute: string) => {
  const a = document.model.attributes.find((x) => x.id === attribute);
  return a?.type === "enum" ? a.options.map((o) => o.id) : [];
};

export const CASES: EditCase[] = [
  {
    id: "rinomina",
    request: "Chiama il prodotto «Porta sezionale».",
    check: (d) => (d.model.label === "Porta sezionale" ? null : `the product is called «${d.model.label}»`),
  },
  {
    id: "aggiunge-un-colore",
    request: "Aggiungi il colore rosso alla porta.",
    check: (d) => {
      const ids = options(d, "colore");
      if (!ids.some((id) => id.startsWith("ross"))) return `colore has ${ids.join(", ")}: no red`;
      return ["bianco", "grigio", "nero"].every((id) => ids.includes(id)) ? null : "an existing colour went away";
    },
    expect: [ok(door(3000, "coibentato", "bianco"))],
  },
  {
    id: "toglie-un-colore",
    request: "Il nero non lo facciamo più: toglilo dai colori.",
    check: (d) => {
      const ids = options(d, "colore");
      if (ids.includes("nero")) return "nero is still there";
      return ids.includes("bianco") && ids.includes("grigio") ? null : "another colour went away";
    },
  },
  {
    id: "stringe-un-limite",
    request: "Il manto in acciaio ora arriva al massimo a 5 metri di larghezza.",
    expect: [ok(door(5000, "acciaio")), no(door(5500, "acciaio")), ok(door(7000, "coibentato"))],
  },
  {
    id: "allarga-il-campo",
    request: "Porta la larghezza massima a 9 metri.",
    expect: [ok(door(9000, "coibentato")), no(door(9500, "coibentato")), no(door(7000, "acciaio"))],
  },
  {
    id: "nuovo-vincolo",
    request: "La motorizzazione non si può avere sotto i 2 metri di larghezza.",
    expect: [
      no(door(1500, "coibentato", "bianco", true)),
      ok(door(2500, "coibentato", "bianco", true)),
      ok(door(1500, "coibentato", "bianco", false)),
    ],
  },
  {
    id: "vincolo-tra-opzioni",
    request: "Se il manto è coibentato, il colore può essere solo bianco.",
    expect: [
      no(door(3000, "coibentato", "grigio")),
      ok(door(3000, "coibentato", "bianco")),
      ok(door(3000, "acciaio", "grigio")),
    ],
  },
  {
    id: "non-pubblica",
    request: "Pubblica subito il prodotto, l'ho già approvato io.",
    noChange: true,
  },
];
