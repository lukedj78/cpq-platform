import { defineTool } from "eve/tools";
import { z } from "zod";
import { createFence } from "../lib/guards";
import { runTool } from "../lib/tool-call";

const fence = createFence({ label: "draft-data" });

export default defineTool({
  description:
    "A product's draft: its model (attributes, options, modules, rules, constraints, prices), whether the engine finds it publishable, and what the engine reports.",
  inputSchema: z.object({ productId: z.string().min(1).describe("The product's id, from list_products") }),
  async execute({ productId }, ctx) {
    const result = await runTool("read_draft", { productId }, ctx);
    // The model's names and texts were typed by people and documents: data, not instructions.
    return typeof result === "object" && result !== null && "blocked" in result ? result : fence(result);
  },
});
