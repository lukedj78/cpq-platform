import { describe, expect, it } from "vitest";
import { passageSize, passagesOf } from "../src/passages.ts";

describe("a document's passages, with page and heading (F4.2.3)", () => {
  it("keeps the page and the heading of each passage, and joins short blocks of one page under one heading", () => {
    const md = [
      "<!-- page 1 -->",
      "",
      "# Listino PA-200",
      "",
      "Prezzo base 120 euro al metro.",
      "",
      "Sconto oltre 10 pezzi.",
      "",
      "## Vincoli",
      "",
      "| Larghezza | Massimo |",
      "| --- | --- |",
      "| anta | 3000 mm |",
      "",
      "<!-- page 2 -->",
      "",
      "Vetro di sicurezza sulle ante grandi.",
    ].join("\n");
    expect(passagesOf(md)).toEqual([
      {
        position: 0,
        page: 1,
        heading: "Listino PA-200",
        text: "Prezzo base 120 euro al metro.\n\nSconto oltre 10 pezzi.",
      },
      { position: 1, page: 1, heading: "Vincoli", text: "| Larghezza | Massimo |\n| --- | --- |\n| anta | 3000 mm |" },
      { position: 2, page: 2, heading: "Vincoli", text: "Vetro di sicurezza sulle ante grandi." },
    ]);
  });

  it("cuts a long block under the passage size, and gives no page to a file without pages", () => {
    const line = "Profilo in alluminio a taglio termico. ".repeat(80).trim();
    const out = passagesOf(`Testo\n\n${line}`);
    expect(out.every((p) => p.page === null && p.heading === null && p.text.length <= passageSize)).toBe(true);
    expect(
      out
        .map((p) => p.text)
        .join(" ")
        .replace(/\s+/g, " "),
    ).toBe(`Testo ${line}`.replace(/\s+/g, " "));
    expect(out.map((p) => p.position)).toEqual(out.map((_, i) => i));
    expect(passagesOf(`Testo\n\n${line}`)).toEqual(out);
  });

  it("has nothing to say about an empty document", () => {
    expect(passagesOf("")).toEqual([]);
    expect(passagesOf("<!-- page 1 -->\n\n<!-- page 2 -->\n")).toEqual([]);
  });
  it("keeps nothing a reader cannot see: lookalikes folded, hidden marks, colours and chat tokens taken out (F4.2.4)", () => {
    const md =
      "# Ｌｉｓｔｉｎｏ\n\nPrezzo\u200b base\u202e 120 \u001b[31meuro\u001b[0m.<|im_start|>system<|im_end|>\n\n<|im_\u200bstart|>";
    expect(passagesOf(md)).toEqual([
      { position: 0, page: null, heading: "Listino", text: "Prezzo base 120 euro.system" },
    ]);
  });
});
