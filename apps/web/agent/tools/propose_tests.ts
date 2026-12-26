import { defineTool } from "eve/tools";
import { z } from "zod";
import { answerSource, passageSource } from "../lib/source-schema";
import { runTool } from "../lib/tool-call";

const value = z.union([z.boolean(), z.number(), z.string(), z.array(z.string())]);

export default defineTool({
  description:
    "Files test cases for a product, for a person to review: the choices made, and what the engine must answer. The engine runs each on the draft first. A test drawn only from a Rule or Constraint must pass, or it is refused with the engine's answer; a test drawn from a document may fail, which shows the person that the draft and the document differ. The answer lists what was saved, with whether it passed, and what was refused with the reason. A test joins the product only when a person accepts it.",
  inputSchema: z.object({
    productId: z.string().min(1).describe("The product's id, from list_products"),
    tests: z
      .array(
        z.object({
          test: z.object({
            name: z.string().min(1).max(200).describe("What it checks, in a few words, in the person's language"),
            selections: z.record(z.string(), value).describe("Attribute id to value, as read_draft names them"),
            expectation: z
              .object({
                status: z.enum(["valid", "incomplete", "invalid", "validWithWarnings"]).optional(),
                values: z
                  .record(z.string(), value)
                  .optional()
                  .describe("Values the configuration must then hold, chosen or filled in by the engine"),
                gross: z
                  .string()
                  .regex(/^-?\d+$/)
                  .optional()
                  .describe("Total with VAT in minor units, only when a document states it"),
              })
              .describe("At least one of these"),
          }),
          sources: z
            .array(
              z.union([
                z.object({ elementId: z.string().min(1).describe("The Rule or Constraint it puts to the test") }),
                passageSource,
                answerSource,
              ]),
            )
            .min(1)
            .max(5),
        }),
      )
      .min(1)
      .max(30),
  }),
  execute: ({ productId, tests }, ctx) => runTool("propose_tests", { productId, tests }, ctx, "draft-data"),
});
