import { describe, expect, it } from "vitest";
import { builtInPacks } from "../sectors/packs.ts";
import { availableValues, evaluate, offeredOptions, validateModel } from "../src/engine.ts";
import type { Selections } from "../src/index.ts";
import { priceWithOrgList } from "../src/org-price.ts";
import { allowed, attr, because, windowCm } from "./helpers.ts";

const cm = windowCm();

describe("finestra: model", () => {
  it("passes static analysis", () => {
    expect(validateModel(cm)).toEqual({ ok: true, diagnostics: [] });
  });
});

describe("finestra: propagation and explanations", () => {
  it("material narrows the profiles and says why", () => {
    const dm = availableValues(cm, { materiale: "alluminio" });
    expect(allowed(dm, "profilo")).toEqual(["all_65", "all_75"]);
    expect(because(dm, "profilo", "pvc_70")).toBe("c_profilo_materiale");
    const ex = attr(dm, "profilo").options!.find((o) => o.id === "pvc_70")!.because;
    expect(ex).toMatchObject({ kind: "constraint", values: { materiale: "alluminio" } });
    // rule default with priority beats the attribute default
    expect(attr(dm, "colore_esterno")).toMatchObject({ value: "grigio_7016", source: "default" });
  });

  it("vasistas bounds the sizes, forces the opening, switches off the insect screen", () => {
    const dm = availableValues(cm, { tipologia: "vasistas" });
    expect(attr(dm, "larghezza").range).toMatchObject({
      min: 400,
      max: 1400,
      maxBecause: { id: "c_dimensioni_tipologia" },
    });
    expect(attr(dm, "altezza").range).toMatchObject({ max: 1000 });
    expect(attr(dm, "apertura")).toMatchObject({ value: "ribalta", source: "forced" });
    expect(attr(dm, "zanzariera")).toMatchObject({ value: false, source: "forced" });
    expect(attr(dm, "zanzariera_tipo").active).toBe(false);
  });

  it("every option offered at the opening leaves a whole window, with its price", () => {
    // Luca, 2026-12-27: on the demo widget only two sashes and the fixed light answered; the others left a measure empty.
    const { document } = builtInPacks.flatMap((p) => p.products).find((p) => p.id === "serramenti/finestra")!;
    const offered = offeredOptions(cm, {});
    const opening = availableValues(cm, {});
    const without: string[] = [];
    for (const def of document.model.attributes) {
      const state = attr(opening, def.id);
      if (def.type !== "enum" || state.active === false || state.hidden) continue;
      for (const id of offered[def.id] ?? def.options.map((o) => o.id)) {
        const s = { [def.id]: id };
        const price = priceWithOrgList(cm, document.priceLists, s, { date: "2026-12-27" }, null);
        if (!price.ok || !evaluate(cm, s).status.startsWith("valid")) without.push(`${def.id}=${id}`);
      }
    }
    expect(without).toEqual([]);
  });

  it("a type proposes measures of its own only where the opening ones do not fit, and never over the person's", () => {
    const measures = (s: Selections) => {
      const dm = availableValues(cm, s);
      return [attr(dm, "larghezza").value, attr(dm, "altezza").value];
    };
    expect(measures({ tipologia: "due_ante" })).toEqual([1200, 1400]);
    expect(measures({ tipologia: "fisso" })).toEqual([1200, 1400]);
    expect(measures({ tipologia: "anta_singola" })).toEqual([900, 1400]);
    expect(measures({ tipologia: "vasistas" })).toEqual([1200, 800]);
    expect(measures({ tipologia: "scorrevole" })).toEqual([1800, 1400]);
    expect(measures({ tipologia: "scorrevole", larghezza: 2600, altezza: 2100 })).toEqual([2600, 2100]);
  });

  it("large glass requires safety glazing (rule) and rejects the default", () => {
    const dm = availableValues(cm, { tipologia: "due_ante", larghezza: 2000, altezza: 2000 });
    expect(allowed(dm, "vetro")).toEqual(["triplo", "stratificato"]);
    expect(because(dm, "vetro", "doppio_be")).toBe("r_vetro_sicurezza");
    expect(attr(dm, "vetro").options!.find((o) => o.id === "doppio")!.because).toMatchObject({ kind: "rule" });
    // PVC is proposed, and its default profile (70 mm) rules out triple glazing: laminated is forced
    const ev = evaluate(cm, { tipologia: "due_ante", larghezza: 2000, altezza: 2000 });
    expect(ev.status).toBe("valid");
    expect(ev.values).toMatchObject({ materiale: "pvc", profilo: "pvc_70", vetro: "stratificato" });
    const pvc = evaluate(cm, { tipologia: "due_ante", larghezza: 2000, altezza: 2000, materiale: "pvc" });
    expect(pvc.values).toMatchObject({ profilo: "pvc_70", vetro: "stratificato" });
  });

  it("triple glazing excludes thin profiles through a formula", () => {
    const dm = availableValues(cm, { vetro: "triplo" });
    expect(allowed(dm, "profilo")).toEqual(["pvc_82", "all_75", "legno_78", "legal_90"]);
    expect(because(dm, "profilo", "pvc_70")).toBe("c_triplo_profilo");
  });

  it("sash weight narrows height through nonlinear formulas (HC4)", () => {
    const dm = availableValues(cm, { tipologia: "scorrevole", larghezza: 3500, vetro: "triplo" });
    // (3500 × h / 2) × 30 / 1e6 <= 130  =>  h <= 2476.19
    expect(attr(dm, "altezza").range).toMatchObject({ max: 2476, maxBecause: { id: "c_peso_anta" } });
  });

  it("hidden attribute: a fixed light has no handle", () => {
    const dm = availableValues(cm, { tipologia: "fisso" });
    expect(attr(dm, "maniglia")).toMatchObject({ hidden: true, value: "nessuna", source: "forced" });
    expect(attr(dm, "colore_ferramenta").hidden).toBe(true);
    expect(attr(dm, "soglia_ribassata").hidden).toBe(true);
  });

  it("the low threshold is offered only on a French window: two sashes or sliding, from 2000 mm", () => {
    const hidden = (inputs: Record<string, unknown>) =>
      attr(availableValues(cm, inputs as Parameters<typeof availableValues>[1]), "soglia_ribassata").hidden;
    expect(hidden({ tipologia: "due_ante" })).toBe(true);
    expect(hidden({ tipologia: "due_ante", altezza: 1999 })).toBe(true);
    expect(hidden({ tipologia: "due_ante", altezza: 2000 })).toBe(false);
    expect(hidden({ tipologia: "scorrevole", altezza: 2100 })).toBe(false);
    expect(hidden({ tipologia: "anta_singola", altezza: 2100 })).toBe(true);
    // Lowering a French window that has it is refused with the reason, never dropped in silence
    const low = evaluate(cm, { tipologia: "due_ante", altezza: 1400, soglia_ribassata: true });
    expect(low.status).not.toBe("valid");
    expect(JSON.stringify(low)).toContain("c_soglia");
  });

  it("alternatives for a selected attribute", () => {
    const dm = availableValues(cm, { materiale: "pvc", vetro: "triplo" }, { alternatives: true });
    expect(attr(dm, "materiale").alternatives).toEqual(["pvc", "alluminio", "legno", "legno_alluminio"]);
    expect(attr(dm, "vetro").alternatives).toEqual(["doppio", "doppio_be", "triplo", "stratificato"]);
    const dm2 = availableValues(cm, { profilo: "pvc_70", vetro: "doppio" }, { alternatives: true });
    expect(attr(dm2, "vetro").alternatives).toEqual(["doppio", "doppio_be", "stratificato"]);
  });
});

describe("finestra: evaluate", () => {
  const full = {
    tipologia: "due_ante",
    materiale: "pvc",
    larghezza: 1400,
    altezza: 1600,
    zanzariera: true,
    zanzariera_tipo: "plisse",
  };

  it("valid with defaults filling the rest", () => {
    const ev = evaluate(cm, full);
    expect(ev.status).toBe("valid");
    expect(ev.values).toMatchObject({
      profilo: "pvc_70",
      apertura: "anta_ribalta",
      vetro: "doppio_be",
      maniglia: "standard",
    });
    expect(ev.formulas).toMatchObject({ area_mm2: 2_240_000, ante: 2, peso_anta_kg: 22.4 });
  });

  it("soft constraint gives validWithWarnings", () => {
    const ev = evaluate(cm, { ...full, tipologia: "scorrevole", larghezza: 2600, vetro: "stratificato" });
    expect(ev.status).toBe("validWithWarnings");
    expect(ev.warnings.map((w) => w.id)).toEqual(["s_trasporto"]);
  });

  it("conflict is invalid, explained, and repairable", () => {
    const ev = evaluate(cm, { ...full, materiale: "legno", colore_esterno: "bianco" });
    expect(ev.status).toBe("invalid");
    expect(ev.violations[0]).toMatchObject({
      id: "c_colore_legno",
      values: { materiale: "legno", colore_esterno: "bianco" },
    });
    expect(ev.repairs).toEqual([{ drop: ["materiale"] }, { drop: ["colore_esterno"] }]);
  });

  it("selection outside the domain is invalid", () => {
    const ev = evaluate(cm, { ...full, larghezza: 9000 });
    expect(ev.status).toBe("invalid");
    expect(ev.selectionErrors[0]!.attr).toBe("larghezza");
  });

  it("module switched off: its attributes are inactive and their selections ignored", () => {
    const ev = evaluate(cm, { ...full, zanzariera: false, zanzariera_tipo: "rullo_verticale" });
    expect(ev.status).toBe("valid");
    expect(ev.ignoredSelections).toEqual(["zanzariera_tipo"]);
    expect(ev.values).not.toHaveProperty("zanzariera_tipo");
  });

  it("proposes what it takes to have a price at every material, with a fly screen, on a large window", () => {
    for (const [materiale, profilo] of [
      ["pvc", "pvc_70"],
      ["alluminio", "all_65"],
      ["legno", "legno_68"],
      ["legno_alluminio", "legal_90"],
    ])
      expect(evaluate(cm, { materiale: materiale! })).toMatchObject({ missing: [], values: { profilo } });
    for (const tipologia of ["anta_singola", "due_ante"])
      expect(evaluate(cm, { tipologia, larghezza: 1000, zanzariera: true }).missing).toEqual([]);
    expect(evaluate(cm, { tipologia: "scorrevole", larghezza: 2000, zanzariera: true }).missing).toEqual([]);
    const large = evaluate(cm, { materiale: "legno", profilo: "legno_78", larghezza: 1500, altezza: 2700 });
    expect(large).toMatchObject({ missing: [], values: { vetro: "stratificato" } });
  });
});
