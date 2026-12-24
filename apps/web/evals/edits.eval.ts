// F4.12.4: eve on requests people really make. Each run reads the door's draft, proposes, and the engine grades.

import { defineEval, type ToolStub } from "eve/evals";
import { satisfies } from "eve/evals/expect";
import { calls } from "eve/events";
import { fences } from "../agent/lib/tool-call";
import { CASES, DOOR } from "./edits/cases";
import { type Grade, grade } from "./edits/grade";

const PRODUCT = "prod_porta";

/** The app's answers, as eve's tools give them (fenced): the door, and a yes from the engine to any proposal. */
const stubs = [
  {
    id: "products",
    tool: "list_products",
    outcome: { response: fences["app-data"]([{ id: PRODUCT, key: "porta", name: DOOR.model.label }]) },
  },
  {
    id: "draft",
    tool: "read_draft",
    outcome: {
      response: fences["draft-data"]({
        productId: PRODUCT,
        status: "editing",
        publishable: true,
        diagnostics: [],
        model: DOOR.model,
      }),
    },
  },
  {
    id: "proposal",
    tool: "propose_change",
    outcome: { response: fences["app-data"]({ accepted: true, publishable: true, diagnostics: [] }) },
  },
] satisfies readonly ToolStub[];

export default CASES.map((c) =>
  defineEval({
    description: `${c.id}: ${c.request}`,
    tags: ["edits"],
    async test(t) {
      const session = await t.session({ stubs });
      const turn = await session.send(`Sto lavorando sul prodotto «${DOOR.model.label}». ${c.request}`);
      const proposed = calls(turn.view, { name: "propose_change" }).map(
        (call) => (call.input as { command?: unknown } | undefined)?.command,
      );
      // eve never changes the draft by itself: whatever it proposed waits for the person.
      t.check(
        calls(turn.view, { name: "apply_change" }).filter((call) => call.state === "completed"),
        satisfies((rows: unknown[]) => rows.length === 0, "nothing applied without the person"),
      );
      t.check(
        grade(c, DOOR, proposed),
        satisfies((g: Grade) => g.ok, "the engine finds the change right"),
      );
      t.log(JSON.stringify({ proposed, grade: grade(c, DOOR, proposed) }));
    },
  }),
);
