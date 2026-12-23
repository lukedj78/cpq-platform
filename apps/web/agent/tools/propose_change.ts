import { ModelCommandSchema } from "@cpq-platform/engine";
import { defineTool } from "eve/tools";
import { z } from "zod";
import { runTool } from "../lib/tool-call";

export default defineTool({
  description:
    "Proposes one change to a product's draft and asks the engine about it, without saving anything. The answer says whether the engine accepts the change and, if so, what it then finds in the draft. Only a person can accept the proposal and put it in the draft.",
  inputSchema: z.object({
    productId: z.string().min(1).describe("The product's id, from list_products"),
    command: ModelCommandSchema.describe("One change: its type and what it adds, updates or removes"),
  }),
  execute: ({ productId, command }, ctx) => runTool("propose_change", { productId, command }, ctx),
});
