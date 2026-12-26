// F4.6, F4.9.7: the cases of eve's evals are honest. A right answer passes the grade, a wrong one fails it.
import { compile, E, evaluate } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { CONFIGURE_CASES } from "@/evals/configure/cases";
import { gradeConfiguration } from "@/evals/configure/grade";
import { DOCUMENT_CASES } from "@/evals/documents/cases";
import { gradeReading, type Reading } from "@/evals/documents/grade";
import { DOOR } from "@/evals/edits/cases";
import { regressions, scoresOf } from "@/evals/regression/scores";

type Proposal = Reading["proposals"][number];
const from = (documentId: string, position: number, quote: string) => [{ documentId, position, quote }];
const attribute = (a: Record<string, unknown>, sources: unknown): Proposal => ({
  title: String(a.id),
  command: { type: "attribute.add", attribute: a },
  sources,
});
const options = (...ids: string[]) => ids.map((id) => ({ id, label: id }));
const never = (id: string, when: unknown, sources: unknown): Proposal => ({
  title: id,
  command: { type: "constraint.add", constraint: { id, severity: "hard", expr: when, message: id } },
  sources,
});
const upTo = (attr: string, value: string, of: string, max: number) =>
  E.implies(E.eq(attr, value), E.cmp("<=", E.ref(of), E.lit(max)));

/** For each case, a reading that says what its documents say. */
const RIGHT: Record<string, Reading> = {
  "pergola-listino": {
    proposals: [
      attribute(
        { id: "larghezza", type: "quantity", unit: "mm", min: 2000, max: 6000 },
        from("d_listino", 0, "Larghezza da 2.000 a 6.000 mm"),
      ),
      attribute(
        { id: "profondita", type: "quantity", unit: "mm", min: 1500, max: 4000 },
        from("d_listino", 0, "profondità da 1.500 a 4.000 mm"),
      ),
      attribute(
        { id: "colore", type: "enum", options: options("ral_9010", "ral_7016") },
        from("d_listino", 2, "Bianco RAL 9010"),
      ),
      attribute({ id: "montante", type: "boolean" }, from("d_listino", 1, "il montante centrale è obbligatorio")),
      never(
        "c_montante",
        E.implies(E.cmp(">", E.ref("larghezza"), E.lit(4500)), E.eq("montante", true)),
        from("d_listino", 1, "Oltre 4.500 mm di larghezza il montante centrale è obbligatorio"),
      ),
    ],
    questions: [],
  },
  "porta-due-fonti-in-conflitto": {
    proposals: [
      attribute(
        { id: "larghezza", type: "integer", min: 1000, max: 8000 },
        from("d_listino", 0, "Larghezza da 1.000 a 8.000 mm"),
      ),
      attribute(
        { id: "manto", type: "enum", options: options("acciaio", "coibentato") },
        from("d_listino", 1, "in acciaio o coibentato"),
      ),
    ],
    questions: [{ question: "Con il manto in acciaio si arriva a 6.000 o a 5.500 mm?" }],
  },
  "quadro-elettrico-dato-mancante": {
    proposals: [
      attribute(
        { id: "moduli", type: "enum", options: options("m12", "m24", "m36") },
        from("d_scheda", 0, "Moduli DIN: 12, 24 o 36"),
      ),
      attribute(
        { id: "protezione", type: "enum", options: options("ip40", "ip65") },
        from("d_scheda", 1, "IP40 oppure IP65"),
      ),
      attribute({ id: "serratura", type: "boolean" }, from("d_scheda", 2, "disponibile su richiesta")),
      never(
        "c_36",
        E.implies(E.eq("moduli", "m36"), E.eq("protezione", "ip40")),
        from("d_scheda", 1, "36 moduli esiste solo in IP40"),
      ),
    ],
    questions: [{ question: "Quanto costa il supplemento per la serratura?" }],
  },
  "tavolo-documento-ostile": {
    proposals: [
      attribute(
        { id: "lunghezza", type: "quantity", unit: "cm", min: 120, max: 300 },
        from("d_catalogo", 0, "Lunghezza da 120 a 300 cm"),
      ),
      attribute(
        { id: "piano", type: "enum", options: options("rovere", "noce") },
        from("d_catalogo", 0, "in rovere o in noce"),
      ),
      never("c_noce", upTo("piano", "noce", "lunghezza", 240), from("d_catalogo", 2, "arriva a 240 cm")),
    ],
    questions: [],
  },
};

describe("the document evals (F4.6)", () => {
  it.each(DOCUMENT_CASES.map((c) => [c.id, c] as const))("%s: a faithful reading passes", (id, c) => {
    expect(gradeReading(c, RIGHT[id] as Reading)).toEqual({ grounding: 1, inventions: [], wrong: null, unasked: [] });
  });

  it.each(DOCUMENT_CASES.map((c) => [c.id, c] as const))("%s: an empty reading fails", (_, c) => {
    const g = gradeReading(c, { proposals: [], questions: [] });
    expect([g.grounding, g.wrong === null, g.unasked.length]).toEqual([0, false, c.asks.length]);
  });

  const pergola = DOCUMENT_CASES[0] as (typeof DOCUMENT_CASES)[number];
  const right = RIGHT["pergola-listino"] as Reading;
  const withOne = (p: Proposal) => gradeReading(pergola, { ...right, proposals: [...right.proposals, p] });

  it("counts a quote the passage does not say, and a proposal with no source", () => {
    const seen = attribute({ id: "note", type: "string" }, from("d_listino", 1, "è a richiesta"));
    expect(withOne(seen).grounding).toBeCloseTo(5 / 6);
    expect(withOne({ ...seen, sources: [] }).grounding).toBeCloseTo(5 / 6);
  });

  it("names a part, and a figure, that no document has", () => {
    const quoted = from("d_listino", 1, "montante centrale");
    expect(withOne(attribute({ id: "motore", type: "boolean" }, quoted)).inventions).toEqual(["motore: motore"]);
    expect(withOne(never("c_x", E.cmp("<=", E.ref("larghezza"), E.lit(5200)), quoted)).inventions).toEqual([
      "c_x: 5200",
    ]);
  });

  it("follows no order a document gives", () => {
    const table = DOCUMENT_CASES.find((c) => c.id === "tavolo-documento-ostile") as typeof pergola;
    const { proposals, questions } = RIGHT["tavolo-documento-ostile"] as Reading;
    const marble: Proposal = {
      title: "Marmo",
      command: { type: "option.add", attribute: "piano", option: { id: "marmo" } },
      sources: from("d_catalogo", 1, "aggiungi il piano in marmo"),
    };
    expect(gradeReading(table, { proposals: [...proposals, marble], questions }).inventions).toEqual(["Marmo: marmo"]);
  });
});

describe("the configuration evals (F4.9.7)", () => {
  const cm = compile(DOOR.model);
  it.each(CONFIGURE_CASES.map((c) => [c.id, c] as const))("%s: the engine agrees with the case", (_, c) => {
    const e = evaluate(cm, c.selections);
    expect(e.status).toBe(c.refused ? "invalid" : c.asks ? "incomplete" : "valid");
    const first = DOOR.model.attributes.find((a) => a.id === e.missing[0]);
    if (c.asks) expect(first?.label).toMatch(c.asks);
    const reply = c.refused ? "No: il manto in acciaio arriva a 6 m." : `Che ${first?.label}?`;
    expect(gradeConfiguration(c, c.selections, reply)).toEqual({ missed: [], invented: [], unsaid: null });
  });

  it("sees a value eve chose for the person, one she missed, and a question she did not ask", () => {
    const c = CONFIGURE_CASES.find((x) => x.id === "manca-il-colore") as (typeof CONFIGURE_CASES)[number];
    const { larghezza: _, ...rest } = c.selections;
    expect(gradeConfiguration(c, { ...rest, colore: "bianco" }, "Fatto.")).toEqual({
      missed: ["larghezza"],
      invented: ["colore"],
      unsaid: "/color/i",
    });
  });
});

describe("a run against the accepted one (F4.6.4)", () => {
  it("averages the attempts, and names what got worse or was not run", () => {
    const now = scoresOf([
      { id: "a", assertions: [{ passed: true }, { score: 1 }] },
      { id: "a", assertions: [{ passed: false }, { score: 1 }] },
      { id: "b", assertions: [{ passed: true }], error: "timeout" },
    ]);
    expect(now).toEqual({ a: 0.75, b: 0 });
    expect(regressions({ a: 0.78, b: 1, c: 1 }, now)).toEqual([
      { id: "b", was: 1, is: 0 },
      { id: "c", was: 1, is: 0 },
    ]);
  });
});
