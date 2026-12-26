import { defineTool } from "eve/tools";
import { z } from "zod";
import { commandGuide } from "../lib/command-guide";
import { runTool } from "../lib/tool-call";

const source = z.union([
  z.object({
    documentId: z.string().min(1),
    position: z.number().int().min(0).describe("The passage's position, from read_document"),
    quote: z.string().min(3).max(600).describe("The passage's own words, copied exactly, that say it"),
  }),
  z.object({
    questionId: z.string().min(1).describe("An answered question, from list_documents"),
    quote: z.string().min(1).max(600).describe("The answer's own words, copied exactly"),
  }),
]);

export default defineTool({
  description: `Files what the documents say about a product for a person to review: changes to the draft, one command each, and the questions to ask where the documents are unclear, disagree or are silent. Nothing enters the draft. Every proposal needs the words it comes from; words that are not in that passage are refused. The engine tries the proposals in order, each on top of the ones before, so send an element before what refers to it. The answer lists what was saved and what was refused with the reason: correct those and send only them again, or ask a question instead. ${commandGuide}`,
  inputSchema: z.object({
    productId: z.string().min(1).describe("The product's id, from list_products"),
    proposals: z
      .array(
        z.object({
          title: z.string().min(1).max(200).describe("A few words naming the element, in the person's language"),
          // The engine checks the command's shape and meaning: eve's door to the domain is the services.
          command: z.object({ type: z.string().min(1) }).passthrough(),
          sources: z.array(source).min(1).max(5),
          confidence: z
            .enum(["high", "medium", "low"])
            .describe(
              "high: the words say it outright; medium: read from a table or put together from more than one place; low: unclear, or the documents disagree",
            ),
          conflict: z.boolean().optional().describe("true when the documents disagree on it: cite each of them"),
        }),
      )
      .max(50),
    questions: z
      .array(
        z.object({
          question: z.string().min(1).max(500).describe("One question, in the person's language"),
          context: z.string().max(500).optional().describe("What the documents say, or that none says it"),
          options: z.array(z.string().min(1).max(120)).max(4).optional().describe("Up to 4 likely answers"),
          sources: z.array(source).max(5).optional(),
        }),
      )
      .max(20)
      .optional(),
  }),
  execute: ({ productId, proposals, questions }, ctx) =>
    runTool("propose_from_documents", { productId, proposals, questions: questions ?? [] }, ctx, "document-data"),
});
