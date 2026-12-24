import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { runTool } from "../lib/tool-call";

const input = z.object({
  productId: z.string().min(1).describe("The product's id, from list_products"),
  command: z
    .object({ type: z.string().min(1) })
    .passthrough()
    .describe("The same change propose_change accepted, unchanged"),
  summary: z
    .string()
    .min(1)
    .max(300)
    .describe("One sentence, in the person's language, saying what the change does to the product"),
});

/**
 * F4.12: puts one change in the draft, only after the person says yes (ADR 0002: eve proposes, the engine decides,
 * a person accepts). The app runs it through the same door as the editor, on the eve channel, so the draft's log
 * names the person and eve; the draft still goes through review before it is published.
 */
export default defineTool({
  description:
    "Puts one change in a product's draft once the person approves it. Call propose_change first and use this only for a change the engine accepted; the person sees the summary and approves or declines. The draft is never published by this: it still needs review.",
  inputSchema: input,
  approval: {
    request: always(),
    prompt: ({ input: i }) => (i as z.infer<typeof input> | undefined)?.summary ?? "Apply the change to the draft?",
  },
  execute: ({ productId, command, summary }, ctx) => runTool("apply_change", { productId, command, summary }, ctx),
});
