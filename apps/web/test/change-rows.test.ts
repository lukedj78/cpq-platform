import type { ChoiceChange } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { changeRows } from "@/components/configure/change-rows";
import { stepWords } from "@/components/configure/step-state";

const word = (v: ChoiceChange["from"]) => (v === undefined ? "da scegliere" : v === false ? "Assente" : String(v));
const rows = (changes: ChoiceChange[], gone: string[]) =>
  changeRows(changes, {
    asked: (id) => !gone.includes(id),
    text: (c, side) => word(c[side]),
    gone: "non serve più",
  });

describe("what a choice changes, in the change dialog", () => {
  it("says only what reads differently, and what is no longer asked", () => {
    expect(
      rows(
        [
          { attr: "tipo", from: "Battente", to: "Fisso" },
          { attr: "maniglia", from: "Standard" },
          { attr: "soglia", from: false },
          { attr: "ferramenta" },
          { attr: "altezza", from: 1400, to: 1200 },
        ],
        ["maniglia", "soglia", "ferramenta"],
      ),
    ).toEqual([
      { id: "tipo", from: "Battente", to: "Fisso" },
      { id: "maniglia", from: "Standard", to: "non serve più" },
      { id: "altezza", from: "1400", to: "1200" },
    ]);
  });

  it("leaves out a change whose words are the same on both sides", () => {
    expect(
      rows(
        [
          { attr: "tipo", from: "A", to: "B" },
          { attr: "note", to: undefined },
        ],
        [],
      ),
    ).toHaveLength(1);
  });
});

describe("what a step holds", () => {
  const boolean = (id: string, label: string) => ({ id, label, type: "boolean" }) as const;
  it("names what is switched on when the step holds nothing else", () => {
    const attrs = [
      { def: boolean("z", "Zanzariera"), value: true },
      { def: boolean("s", "Soglia"), value: false },
    ];
    expect(stepWords(attrs, String)).toBe("Zanzariera");
    expect(stepWords(attrs.slice(1), String)).toBe("");
  });
});
