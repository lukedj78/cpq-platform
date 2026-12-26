import { defineTool } from "eve/tools";
import { z } from "zod";
import { runTool } from "../lib/tool-call";

export default defineTool({
  description:
    "The documents a company gave for a product (price lists, spec sheets, schedules), each with its id, kind, pages and whether it can be read yet; what was already drawn from them (titles of the proposals, and whether a person accepted or refused them); and the questions asked so far with the person's answers.",
  inputSchema: z.object({ productId: z.string().min(1).describe("The product's id, from list_products") }),
  execute: ({ productId }, ctx) => runTool("list_documents", { productId }, ctx, "document-data"),
});
