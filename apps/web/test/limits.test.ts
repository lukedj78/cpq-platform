import { readFileSync } from "node:fs";
import { availableValues, compile, type Selections } from "@cpq-platform/engine";
import { describe, expect, it } from "vitest";
import { keptRange } from "../components/configure/limits";

const cm = compile(
  JSON.parse(
    readFileSync(
      new URL("../../../packages/engine/sectors/json/serramenti/finestra.model.json", import.meta.url),
      "utf8",
    ),
  ),
);
const limits = (selections: Selections, id: string) => {
  const { [id]: _own, ...others } = selections;
  const free = availableValues(cm, others).attributes.find((a) => a.id === id)?.range;
  return keptRange(cm, selections, availableValues(cm, selections), id, free);
};

describe("how far a measure goes", () => {
  it("stops where the proposed type would go, with the reason", () => {
    expect(limits({}, "larghezza")).toMatchObject({
      min: 800,
      max: 2000,
      minBecause: { id: "c_dimensioni_tipologia" },
    });
  });

  it("stops at 800 for a French window with a low threshold, 2560 high, where 780 took every proposal away", () => {
    // What Luca saw (2026-12-22): 780 x 2560 with the threshold on.
    const luca = { altezza: 2560, soglia_ribassata: true, profilo: "pvc_82", vetro: "doppio_be" };
    expect(limits({ ...luca, larghezza: 1200 }, "larghezza")?.min).toBe(800);
    // Already contradictory (an old configuration), it keeps the engine's whole range: the measure may be the way out.
    expect(limits({ ...luca, larghezza: 780 }, "larghezza")?.min).toBe(400);
  });

  it("follows the type chosen, and lets a proposal give way to another", () => {
    expect(limits({ tipologia: "anta_singola" }, "larghezza")).toMatchObject({ min: 400, max: 1100 });
    // Past 2400 mm the proposed 70 mm profile gives way to the 82 mm one.
    expect(limits({}, "altezza")?.max).toBe(2800);
  });
});
