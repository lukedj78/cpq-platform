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
const limits = (selections: Selections, id: string, settled: string[] = []) => {
  const { [id]: _own, ...others } = selections;
  const free = availableValues(cm, others).attributes.find((a) => a.id === id)?.range;
  return keptRange(cm, selections, availableValues(cm, selections), id, free, (x) => settled.includes(x));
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

  it("never changes what a step gone past proposed for something else", () => {
    // With a fly screen only a single sash is left under 800 mm: the engine would turn the two sashes into one.
    const screen = { zanzariera: true, zanzariera_tipo: "plisse", larghezza: 1200, altezza: 1400 };
    expect(limits(screen, "larghezza")?.min).toBe(400);
    expect(limits(screen, "larghezza", ["tipologia"])?.min).toBe(800);
    // The profile proposed in a step gone past is thin: it holds up to 2400 mm.
    expect(limits({}, "altezza", ["profilo"])).toMatchObject({ max: 2400, maxBecause: { id: "c_altezza_profilo" } });
    // One the measure itself brought about follows it back.
    expect(limits({ altezza: 2600 }, "altezza", ["profilo"])).toMatchObject({ min: 400, max: 2800 });
  });

  it("leaves room for a glass proposed in place of another", () => {
    // Past 3,5 m² laminated glass is proposed: nothing is lost, and the window is as high as its profile allows.
    expect(limits({ materiale: "legno", profilo: "legno_78", larghezza: 1500 }, "altezza", ["vetro"])?.max).toBe(2800);
  });
});
