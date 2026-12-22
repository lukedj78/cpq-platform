import { describe, expect, it } from "vitest";
import { builtInPacks, industryPacks } from "../sectors/packs.ts";
import { pb300Model, pb300PriceList } from "../sectors/pb300.ts";
import { windowModel, windowPriceList2026 } from "../sectors/window.ts";
import { availableValues, compile, evaluate } from "../src/engine.ts";
import { price } from "../src/price.ts";
import { buildScene, PartLibrarySchema } from "../src/scene.ts";
import { describeVisual } from "../src/visual.ts";
import { randomSelections, randomWalk } from "../src/walk.ts";
import { attr, because, roundTrip } from "./helpers.ts";

const today = { date: "2026-12-21" };
const window = compile(roundTrip(windowModel));
const pb300 = compile(roundTrip(pb300Model));
const alu = {
  tipologia: "due_ante",
  materiale: "alluminio",
  profilo: "all_75",
  larghezza: 1200,
  altezza: 1400,
  apertura: "battente",
  maniglia: "standard",
};

describe("RAL colours of the sector packs", () => {
  it("draws every colour choice in 3D with the colour of its sample", () => {
    let checked = 0;
    for (const pack of builtInPacks)
      for (const p of pack.products) {
        const id = p.id.split("/")[1];
        const parts = pack.files[`${id}.parts.json`];
        if (!parts) continue;
        const { materials } = PartLibrarySchema.parse(JSON.parse(parts));
        for (const a of industryPacks.find((x) => x.id === p.id)!.document.model.attributes)
          for (const o of a.type === "enum" ? a.options : [])
            if (o.swatch) {
              // The hardware's finishes have materials of their own: its white is not the frame's.
              const material = a.id === "colore_ferramenta" ? `hw_${o.id}` : o.id;
              expect(materials[material]?.color, `${p.id} ${a.id} ${o.id}`).toBe(o.swatch);
              checked++;
            }
      }
    expect(checked).toBeGreaterThan(40);
  });

  it("keeps the RAL colours outside the film range for aluminium", () => {
    const pvc = availableValues(window, { materiale: "pvc" });
    expect(because(pvc, "colore_esterno", "ral_9005")).toBe("c_ral_custom");
    expect(because(pvc, "colore_interno", "ral_9005")).toBe("c_ral_interno");
    const open = attr(availableValues(window, { materiale: "alluminio" }), "colore_esterno").options!;
    expect(open.find((o) => o.id === "ral_9005")?.allowed).toBe(true);
  });

  it("prices them as the list already prices a RAL on request, once for both sides", () => {
    const net = (s: object) => {
      const q = price(window, [roundTrip(windowPriceList2026)], { ...alu, ...s }, today);
      if (!q.ok) throw new Error(q.reason);
      return q.net;
    };
    const custom = net({ colore_esterno: "ral_custom", ral_codice: "RAL 5011" });
    expect(net({ colore_esterno: "ral_9005" })).toBe(custom);
    expect(net({ colore_esterno: "ral_9005", colore_interno: "ral_9010" })).toBe(custom);
    expect(net({ colore_esterno: "grigio_7016" })).not.toBe(custom);
  });

  it("asks for the RAL code only when the colour is another RAL", () => {
    expect(evaluate(window, { ...alu, colore_esterno: "ral_custom" }).missing).toContain("ral_codice");
    expect(evaluate(window, { ...alu, colore_esterno: "ral_9005" }).missing).not.toContain("ral_codice");
  });

  it("PB-300: the chosen colour reaches the 3D parts, and any RAL but 9010 carries the 8%", () => {
    const pack = builtInPacks.find((p) => p.id === "tende-pergole")!;
    const library = PartLibrarySchema.parse(JSON.parse(pack.files["pb_300.parts.json"]!));
    const d = describeVisual(pb300, { colore: "ral_6005" });
    if ("error" in d) throw new Error(d.error);
    const s = buildScene(d, library);
    expect(s.unknownMaterials).toEqual([]);
    expect(new Set(s.meshes.map((m) => m.material))).toEqual(new Set(["ral_6005"]));
    const lists = [roundTrip(pb300PriceList)];
    const net = (colore: string) => {
      const q = price(pb300, lists, { colore }, today);
      return q.ok && q.net;
    };
    expect(net("ral_6005")).toBe(net("ral7016"));
    expect(net("ral9010")).toBe("786000");
  });

  it("random valid values never stop at a RAL code nobody wrote", () => {
    const seeds = Array.from({ length: 150 }, (_, i) => i * 7919);
    const missing = (seed: number) => evaluate(window, randomWalk(window, seed).steps.at(-1)!.selections).missing;
    expect(seeds.some((seed) => missing(seed).includes("ral_codice"))).toBe(true);
    for (const seed of seeds)
      expect(["valid", "validWithWarnings"]).toContain(evaluate(window, randomSelections(window, seed)).status);
    expect(randomSelections(window, 7)).toEqual(randomSelections(window, 7));
  });
});
