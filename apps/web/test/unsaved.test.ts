import { expect, it } from "vitest";
import { sameChoices } from "@/components/configure/unsaved";

it("compares choices whatever their order", () => {
  expect(sameChoices({ tipo: "fisso", larghezza: 1200 }, { larghezza: 1200, tipo: "fisso" })).toBe(true);
  expect(sameChoices({ tipo: "fisso" }, { tipo: "fisso", larghezza: 1200 })).toBe(false);
  expect(sameChoices({ larghezza: 1200 }, { larghezza: 1300 })).toBe(false);
});
