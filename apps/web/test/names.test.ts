import { describe, expect, it } from "vitest";
import { calledOf, spoken } from "../lib/model/names";

describe("the name of an element", () => {
  it.each([
    ["r_alluminio_colori", "Alluminio colori"],
    ["c_altezza_profilo", "Altezza profilo"],
    ["area_mm2", "Area mm²"],
    ["peso_vetro_kg_m2", "Peso vetro kg m²"],
    ["ante", "Ante"],
    ["r_07", "R 07"],
  ])("says %s in words", (id, words) => {
    expect(spoken(id)).toBe(words);
  });

  it("is the one it was given, when there is one", () => {
    expect(calledOf({ id: "r_07", label: "Montante oltre i 4,5 m" })).toBe("Montante oltre i 4,5 m");
    expect(calledOf({ id: "r_07" })).toBe("R 07");
  });
});
