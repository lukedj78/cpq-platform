import { defineTool } from "eve/tools";
import { z } from "zod";
import { runTool } from "../lib/tool-call";

export default defineTool({
  description:
    "A product's test cases and whether each passes on the draft; the tests already proposed (accepted, refused or waiting); and the Rules that no test sets off, each with choices, found by the engine, that set it off (null when it found none).",
  inputSchema: z.object({ productId: z.string().min(1).describe("The product's id, from list_products") }),
  execute: ({ productId }, ctx) => runTool("read_tests", { productId }, ctx, "draft-data"),
});
