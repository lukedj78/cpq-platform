import { defineTool } from "eve/tools";
import { z } from "zod";
import { runTool } from "../lib/tool-call";

export default defineTool({
  description:
    "Asks the person one question of an interview about a product. The question waits on the interview page; the person's answer comes back in their next message and, word for word, in list_documents, where propose_from_documents can quote it by the question's id. Refused while another question of the interview waits.",
  inputSchema: z.object({
    productId: z.string().min(1).describe("The product's id, from list_products"),
    topic: z
      .enum(["structure", "components", "finishes", "rules", "prices", "limits"])
      .describe(
        "structure: what it is made of, its sizes; components: parts and accessories; finishes: colours, materials; rules: what goes with what, what follows from a choice; prices; limits: what cannot be made",
      ),
    question: z.string().min(1).max(500).describe("One question, in the person's language, about one thing"),
    context: z.string().max(500).optional().describe("Why you ask, when it is not plain"),
    options: z.array(z.string().min(1).max(120)).max(4).optional().describe("Up to 4 likely answers, if there are"),
  }),
  execute: (input, ctx) => runTool("ask_question", input, ctx, "document-data"),
});
