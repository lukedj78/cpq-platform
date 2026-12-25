import { defineTool } from "eve/tools";
import { z } from "zod";
import { runTool } from "../lib/tool-call";

export default defineTool({
  description:
    "Proposes a configuration of a product, as the values the person asked for, and asks the engine about it without saving anything. The answer says whether the configuration is valid, incomplete or invalid, every value the engine decided, what is still missing with the values it still allows, the one question to ask next (`ask`), why it refuses (each constraint or rule in the model's words), values the model does not have, and the price in minor units (cents). Only the person can apply the proposal in the configurator and save it.",
  inputSchema: z.object({
    productId: z.string().min(1).describe("The product's id, from list_products"),
    selections: z
      .record(z.string(), z.union([z.boolean(), z.number(), z.string(), z.array(z.string())]))
      .describe(
        "Attribute id to value, only for what the person asked: an option id for a choice, a number for a measure, true or false for a yes/no, a list of option ids for a multiple choice",
      ),
    locale: z.string().optional().describe("The person's language, e.g. it or en, for the engine's messages"),
  }),
  execute: ({ productId, selections, locale }, ctx) =>
    runTool("propose_configuration", { productId, selections, ...(locale ? { locale } : {}) }, ctx),
});
