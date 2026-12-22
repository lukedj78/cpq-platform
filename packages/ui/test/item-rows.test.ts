import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// A clickable row whose size has no padding at its sides gets the pointer's fill flush on its words (Luca's «errore
// nell'hover» on the Home and on the configurators). Every such size must be in RULE, which gives it room.
const source = readFileSync(new URL("../src/components/item.tsx", import.meta.url), "utf8");

describe("Item rows with no side padding", () => {
  const flat = [...new Set([...source.matchAll(/data-\[size=([a-z0-9]+)\]:px-0/g)].map((m) => m[1]))];
  const ruleBlock = source.match(/export const RULE[^{]*\{([^}]*)\}/)?.[1] ?? "";
  const ruled = [...ruleBlock.matchAll(/^\s*([a-z0-9]+):/gm)].map((m) => m[1]);

  it("finds them", () => {
    expect(flat.length).toBeGreaterThan(0);
  });

  it.each(flat)("%s is drawn as a ruled row", (size) => {
    expect(ruled).toContain(size);
  });

  it("draws no border of its own on a ruled size", () => {
    for (const size of ruled) {
      expect(source).not.toMatch(new RegExp(`data-\\[size=${size}\\]:border-[tb]-(border|\\()`));
    }
  });
});
