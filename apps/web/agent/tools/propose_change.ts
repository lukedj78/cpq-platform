import { defineTool } from "eve/tools";
import { z } from "zod";
import { runTool } from "../lib/tool-call";

export default defineTool({
  description:
    "Proposes one change to a product's draft and asks the engine about it, without saving anything. The answer says whether the engine accepts the change and, if so, what it then finds in the draft and its effect: the elements it changes, the test cases it would make fail and the saved configurations that would come out differently. Only a person can accept the proposal and put it in the draft.",
  inputSchema: z.object({
    productId: z.string().min(1).describe("The product's id, from list_products"),
    // The engine checks the command's shape and meaning (the app answers): eve's door to the domain is the services.
    command: z
      .object({ type: z.string().min(1) })
      .passthrough()
      .describe(
        "One change, as read_draft's model shows the elements: its type (product.rename, module.add|update|remove, attribute.add|update|remove, option.add|remove, constraint.add|update|remove, rule.add|update|remove, formula.add|update|remove, table.add|update|remove, model.reorder, visual.set, drawing.set) and what it adds, updates or removes",
      ),
    summary: z
      .string()
      .min(1)
      .max(300)
      .optional()
      .describe("One sentence, in the person's language, saying what the change does to the product"),
  }),
  execute: ({ productId, command, summary }, ctx) => runTool("propose_change", { productId, command, summary }, ctx),
});
