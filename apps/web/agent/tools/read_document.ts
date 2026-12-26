import { defineTool } from "eve/tools";
import { z } from "zod";
import { runTool } from "../lib/tool-call";

export default defineTool({
  description:
    "A document's passages in order, each with its position, page and heading. A long document comes in parts: when `next` is not null, call again with `from` set to it, until the whole document is read.",
  inputSchema: z.object({
    documentId: z.string().min(1).describe("The document's id, from list_documents"),
    from: z.number().int().min(0).optional().describe("The position to start from; the first passage when left out"),
  }),
  execute: ({ documentId, from }, ctx) =>
    runTool("read_document", { documentId, ...(from === undefined ? {} : { from }) }, ctx, "document-data"),
});
