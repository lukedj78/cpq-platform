import { z } from "zod";

/** Where something eve proposes comes from: words in a document's passage, or in a person's answer (F4.3). */
export const passageSource = z.object({
  documentId: z.string().min(1),
  position: z.number().int().min(0).describe("The passage's position, from read_document"),
  quote: z.string().min(3).max(600).describe("The passage's own words, copied exactly, that say it"),
});
export const answerSource = z.object({
  questionId: z.string().min(1).describe("An answered question, from list_documents"),
  quote: z.string().min(1).max(600).describe("The answer's own words, copied exactly"),
});
