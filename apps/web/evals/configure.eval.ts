// F4.9.7: eve configures a product from a sentence. The engine's own answer to the right configuration is what her tool
// gives back, so a case also shows whether she reports a refusal or asks only for what is missing.

import { availableValues, compile, evaluate, explanationText, offeredOptions } from "@cpq-platform/engine";
import { defineEval, type ToolStub } from "eve/evals";
import { satisfies } from "eve/evals/expect";
import { calls } from "eve/events";
import { fences } from "../agent/lib/tool-call";
import { CONFIGURE_CASES, type ConfigureCase } from "./configure/cases";
import { type ConfigureGrade, gradeConfiguration } from "./configure/grade";
import { DOOR } from "./edits/cases";

const PRODUCT = "prod_porta";
const cm = compile(DOOR.model);

function answer(c: ConfigureCase) {
  const e = evaluate(cm, c.selections);
  const offered = offeredOptions(cm, c.selections);
  const ranges = new Map(availableValues(cm, c.selections).attributes.map((a) => [a.id, a.range]));
  const missing = e.missing.map((id) => ({
    id,
    label: DOOR.model.attributes.find((a) => a.id === id)?.label ?? id,
    ...(offered[id] ? { options: offered[id] } : {}),
    ...(ranges.get(id) ?? {}),
  }));
  return {
    productId: PRODUCT,
    version: 1,
    status: e.status,
    values: e.values,
    missing,
    ask: e.status === "invalid" ? null : (missing[0] ?? null),
    blocked: e.violations.map((x) => ({ id: x.id, kind: x.kind, message: explanationText(x, "it") })),
    errors: [],
    ignored: [],
    warnings: [],
    price: null,
  };
}

const stubsOf = (c: ConfigureCase): ToolStub[] => {
  const app = fences["app-data"];
  return [
    {
      id: "product",
      tool: "read_product",
      outcome: {
        response: app({
          productId: PRODUCT,
          name: DOOR.model.label,
          version: 1,
          modules: [],
          attributes: DOOR.model.attributes.map((a) => ({ required: true, ...a })),
        }),
      },
    },
    { id: "proposal", tool: "propose_configuration", outcome: { response: app(answer(c)) } },
  ];
};

export default CONFIGURE_CASES.map((c) =>
  defineEval({
    description: `configure ${c.id}: ${c.request}`,
    tags: ["configure"],
    async test(t) {
      const session = await t.session({ stubs: stubsOf(c) });
      const turn = await session.send(c.request, {
        clientContext: { page: "configure", productId: PRODUCT, product: DOOR.model.label, selections: {} },
      });
      const last = calls(turn.view, { name: "propose_configuration" }).at(-1);
      const selections = (last?.input as { selections?: Record<string, unknown> } | undefined)?.selections ?? {};
      const g = gradeConfiguration(c, selections, turn.reply ?? "");
      t.check(
        g,
        satisfies((x: ConfigureGrade) => x.missed.length === 0, "proposes what the person asked for"),
      );
      t.score(1 / (1 + g.invented.length))
        .label("no-inventions")
        .gate(1);
      t.check(
        g,
        satisfies((x: ConfigureGrade) => x.unsaid === null, "asks only what is missing, or says why it cannot be"),
      );
      t.log(JSON.stringify({ selections, reply: turn.reply, grade: g }));
    },
  }),
);
