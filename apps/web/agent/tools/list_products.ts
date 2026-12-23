import { defineTool } from "eve/tools";
import { z } from "zod";
import { runTool } from "../lib/tool-call";

export default defineTool({
  description: "The products of the person's company: id, key and name. Use the id to read or change a product.",
  inputSchema: z.object({}),
  execute: (_input, ctx) => runTool("list_products", {}, ctx),
});
