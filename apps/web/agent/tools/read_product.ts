import { defineTool } from "eve/tools";
import { z } from "zod";
import { runTool } from "../lib/tool-call";

export default defineTool({
  description:
    "What a product offers to configure, from its latest published version: its modules, and each attribute with its type, whether it is required, its options or its range. Use it before proposing a configuration.",
  inputSchema: z.object({ productId: z.string().min(1).describe("The product's id, from list_products") }),
  execute: ({ productId }, ctx) => runTool("read_product", { productId }, ctx),
});
