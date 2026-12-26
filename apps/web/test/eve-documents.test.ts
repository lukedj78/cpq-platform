// F4.3: what eve is told about the draft's commands is what the engine takes, all together and in that order.
import { applyCommand, checkDraft, emptyDraft } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { commandExamples, commandGuide } from "@/agent/lib/command-guide";
import { fences } from "@/agent/lib/tool-call";

describe("eve reads documents (F4.3)", () => {
  it("has examples the engine accepts, one on top of the other, ending in a draft it can run", () => {
    let draft = emptyDraft("pergola", "Pergola");
    for (const command of commandExamples) {
      const r = applyCommand(draft, command);
      if (!r.ok) throw new Error(`${command.type}: ${r.message}`);
      draft = r.document;
      expect(commandGuide).toContain(JSON.stringify(command));
    }
    expect(checkDraft(draft)).toMatchObject({ publishable: true });
  });

  it("reads a whole part of a document, uncut", () => {
    const passages = Array.from({ length: 20 }, (_, position) => ({ position, text: "|\n".repeat(600) }));
    const out = fences["document-data"]({ passages });
    expect(out).toContain('"position":19');
  });
});
