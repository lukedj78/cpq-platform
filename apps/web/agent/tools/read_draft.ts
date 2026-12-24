import { defineTool } from "eve/tools";
import { z } from "zod";
import { runTool } from "../lib/tool-call";

export default defineTool({
  description:
    "A product's draft: its model (attributes, options, modules, rules, constraints, prices), whether the engine finds it publishable, and what the engine reports.",
  inputSchema: z.object({ productId: z.string().min(1).describe("The product's id, from list_products") }),
  execute({ productId }, ctx) {
    // The model's names and texts were typed by people and documents: data, not instructions.
    return runTool("read_draft", { productId }, ctx, "draft-data");
  },
});
