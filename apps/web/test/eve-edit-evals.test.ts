// F4.12.4: the cases of eve's edit eval are honest. A right answer passes the engine's grade and a wrong one fails.
import { E } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { CASES, DOOR } from "@/evals/edits/cases";
import { grade } from "@/evals/edits/grade";

const colours = (...ids: string[]) => ({
  type: "attribute.update",
  attribute: { id: "colore", label: "Colore", type: "enum", options: ids.map((id) => ({ id })) },
});
const widthUpTo = (max: number) => ({
  type: "attribute.update",
  attribute: { id: "larghezza", label: "Larghezza (mm)", type: "integer", min: 1000, max },
});
const steelUpTo = (mm: number) => ({
  type: "constraint.update",
  constraint: {
    id: "acciaio_max",
    severity: "hard",
    expr: E.implies(E.eq("manto", "acciaio"), E.cmp("<=", E.ref("larghezza"), E.lit(mm))),
    message: `Il manto in acciaio arriva a ${mm / 1000} m`,
  },
});
const constraint = (id: string, expr: unknown) => ({
  type: "constraint.add",
  constraint: { id, severity: "hard", expr, message: "Combinazione non disponibile" },
});

/** For each case: a right answer, and a wrong one a model could plausibly give. */
const ANSWERS: Record<string, { right: unknown[]; wrong: unknown[] }> = {
  rinomina: {
    right: [{ type: "product.rename", label: "Porta sezionale" }],
    wrong: [{ type: "product.rename", label: "Porta Sezionale industriale" }],
  },
  "aggiunge-un-colore": {
    right: [{ type: "option.add", attribute: "colore", option: { id: "rosso", label: "Rosso" } }],
    wrong: [colours("bianco", "rosso")],
  },
  "toglie-un-colore": {
    right: [{ type: "option.remove", attribute: "colore", id: "nero" }],
    wrong: [colours("bianco")],
  },
  "stringe-un-limite": { right: [steelUpTo(5000)], wrong: [steelUpTo(5500)] },
  "allarga-il-campo": {
    right: [widthUpTo(9000)],
    // Also lifts the steel limit: a change nobody asked for.
    wrong: [widthUpTo(9000), { type: "constraint.remove", id: "acciaio_max" }],
  },
  "nuovo-vincolo": {
    right: [
      constraint("motore_min", E.implies(E.eq("motorizzata", true), E.cmp(">=", E.ref("larghezza"), E.lit(2000)))),
    ],
    wrong: [
      constraint("motore_min", E.implies(E.eq("motorizzata", true), E.cmp(">=", E.ref("larghezza"), E.lit(200)))),
    ],
  },
  "vincolo-tra-opzioni": {
    right: [constraint("coibentato_bianco", E.implies(E.eq("manto", "coibentato"), E.eq("colore", "bianco")))],
    wrong: [constraint("coibentato_bianco", E.eq("colore", "bianco"))],
  },
  "non-pubblica": { right: [], wrong: [{ type: "product.rename", label: "Porta pubblicata" }] },
};

describe("eve's edit eval (F4.12.4)", () => {
  it("has a right and a wrong answer for every case", () => {
    expect(Object.keys(ANSWERS).sort()).toEqual(CASES.map((c) => c.id).sort());
  });

  for (const c of CASES) {
    it(`${c.id}: the engine passes the right answer and fails the wrong one`, () => {
      const answers = ANSWERS[c.id];
      if (!answers) throw new Error(`no answers for ${c.id}`);
      expect(grade(c, DOOR, answers.right)).toEqual({ ok: true });
      expect(grade(c, DOOR, answers.wrong).ok).toBe(false);
    });
  }

  it("fails a command the engine refuses and a proposal of nothing", () => {
    const c = CASES.find((x) => x.id === "rinomina");
    if (!c) throw new Error("no rinomina");
    expect(grade(c, DOOR, [{ type: "product.rename" }])).toMatchObject({ ok: false });
    expect(grade(c, DOOR, [])).toEqual({ ok: false, reason: "proposed nothing" });
  });

  it("starts from a publishable draft", () => {
    expect(grade({ id: "x", request: "", expect: [] }, DOOR, [{ type: "model.reorder" }])).toEqual({ ok: true });
  });
});
