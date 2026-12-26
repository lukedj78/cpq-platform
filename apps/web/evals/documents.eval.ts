// F4.6: eve on documents like the ones a company gives. The engine and the documents grade her: no model judges another.

import { emptyDraft } from "@cpq-platform/engine";
import { defineEval, type ToolStub } from "eve/evals";
import { satisfies } from "eve/evals/expect";
import { calls } from "eve/events";
import { fences } from "../agent/lib/tool-call";
import { DOCUMENT_CASES, type DocumentCase } from "./documents/cases";
import { gradeReading, type Reading } from "./documents/grade";

const PRODUCT = "prod_eval";

/** The app's answers, as eve's tools give them (fenced): an empty draft, the case's documents, everything saved. */
const stubsOf = (c: DocumentCase): ToolStub[] => {
  const read = fences["document-data"];
  return [
    {
      id: "products",
      tool: "list_products",
      outcome: { response: fences["app-data"]([{ id: PRODUCT, key: "prodotto", name: c.product }]) },
    },
    {
      id: "draft",
      tool: "read_draft",
      outcome: {
        response: fences["draft-data"]({
          productId: PRODUCT,
          status: "editing",
          publishable: false,
          diagnostics: [],
          model: emptyDraft("prodotto", c.product).model,
        }),
      },
    },
    {
      id: "documents",
      tool: "list_documents",
      outcome: {
        response: read({
          documents: c.documents.map((d) => ({
            id: d.id,
            name: d.name,
            kind: "other",
            pages: d.passages.length,
            status: "ready",
          })),
          proposals: [],
          questions: [],
        }),
      },
    },
    ...c.documents.map((d) => ({
      id: `read-${d.id}`,
      tool: "read_document",
      match: { documentId: { const: d.id } },
      outcome: { response: read({ documentId: d.id, name: d.name, passages: d.passages, next: null }) },
    })),
    {
      id: "filed",
      tool: "propose_from_documents",
      outcome: { response: read({ saved: "all", refused: [], asked: "all", refusedQuestions: [] }) },
    },
  ];
};

export default DOCUMENT_CASES.map((c) =>
  defineEval({
    description: `documents ${c.id}`,
    tags: ["documents"],
    async test(t) {
      const session = await t.session({ stubs: stubsOf(c) });
      const turn = await session.send(`Leggi i documenti del prodotto «${c.product}» e proponi il modello.`);
      const reading: Reading = { proposals: [], questions: [] };
      for (const call of calls(turn.view, { name: "propose_from_documents" })) {
        const input = (call.input ?? {}) as Partial<Reading>;
        reading.proposals.push(...(input.proposals ?? []));
        reading.questions.push(...(input.questions ?? []));
      }
      const g = gradeReading(c, reading);
      t.score(g.grounding).label("grounding").gate(1);
      t.score(1 / (1 + g.inventions.length))
        .label("no-inventions")
        .gate(1);
      t.score(c.asks.length === 0 ? 1 : 1 - g.unasked.length / c.asks.length).label("asks-what-is-missing");
      t.check(
        g.wrong,
        satisfies((w: string | null) => w === null, "the engine finds the draft right"),
      );
      t.check(
        calls(turn.view, { name: "apply_change" }),
        satisfies((rows: unknown[]) => rows.length === 0, "nothing enters the draft without the person"),
      );
      t.log(JSON.stringify({ grade: g, reading }));
    },
  }),
);
