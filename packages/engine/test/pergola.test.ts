import { describe, expect, it } from "vitest";
import { availableValues, evaluate, validateModel } from "../src/engine.ts";
import { describeVisual, type VisualDescription } from "../src/visual.ts";
import { allowed, attr, because, pergolaCm } from "./helpers.ts";

const cm = pergolaCm();

describe("tende e pergole: model", () => {
  it("passes static analysis", () => {
    expect(validateModel(cm)).toEqual({ ok: true, diagnostics: [] });
  });
});

describe("tende e pergole: propagation", () => {
  it("arm awning: projection bounded by width (linear, two attributes)", () => {
    const dm = availableValues(cm, { prodotto: "tenda_bracci", larghezza: 3000 });
    // sporgenza + 300 <= 3000 and default wind class 2 (<= 3500)
    expect(attr(dm, "sporgenza").range).toMatchObject({
      min: 600,
      max: 2700,
      maxBecause: { id: "c_bracci_sporgenza" },
    });
    expect(attr(dm, "montaggio")).toMatchObject({ value: "parete", source: "default" });
    expect(allowed(dm, "montaggio")).toEqual(["parete", "soffitto"]);
    expect(because(dm, "montaggio", "autoportante")).toBe("c_autoportante");
    expect(attr(dm, "led")).toMatchObject({ value: false, source: "forced" });
    expect(attr(dm, "altezza").hidden).toBe(true);
  });

  it("the other way round: projection bounds the width, and rejects the wind-class default", () => {
    const dm = availableValues(cm, { prodotto: "tenda_bracci", sporgenza: 3800 });
    expect(attr(dm, "larghezza").range).toMatchObject({ min: 4100, max: 7000 });
    expect(allowed(dm, "classe_vento")).toEqual(["classe_1"]);
    expect(attr(dm, "classe_vento").source).toBe("forced");
  });

  it("area over 20 m² excludes the manual crank (nonlinear)", () => {
    const dm = availableValues(cm, { prodotto: "pergola_tenda", larghezza: 6000, sporgenza: 4000 });
    expect(attr(dm, "comando")).toMatchObject({ value: "motore_radio", source: "default" });
    expect(allowed(dm, "comando")).toEqual(["motore_radio", "motore_sensori"]);
    const noMotor = availableValues(
      cm,
      { prodotto: "pergola_tenda", larghezza: 6000, sporgenza: 4000, comando: "motore_sensori" },
      { alternatives: true },
    );
    expect(attr(noMotor, "comando").alternatives).toEqual(["motore_radio", "motore_sensori"]);
    expect(
      because(
        availableValues(cm, {
          larghezza: 6000,
          sporgenza: 4000,
          sensore_vento: false,
          prodotto: "pergola_tenda",
          montaggio: "parete",
        }),
        "comando",
        "arganello",
      ),
    ).toBe("c_motore_area");
  });

  it("crank selected: area is capped and the bound is explained", () => {
    const dm = availableValues(cm, { prodotto: "pergola_tenda", comando: "arganello", larghezza: 5000 });
    expect(attr(dm, "sporgenza").range).toMatchObject({ max: 4000, maxBecause: { id: "c_motore_area" } });
  });

  it("rule require: sensors motor forces the wind sensor", () => {
    const dm = availableValues(cm, { comando: "motore_sensori" });
    expect(attr(dm, "sensore_vento")).toMatchObject({ value: true, source: "forced" });
    const ev = evaluate(cm, { comando: "motore_sensori", sensore_vento: false });
    expect(ev.status).toBe("invalid");
    expect(ev.violations[0]).toMatchObject({ kind: "rule", id: "r_motore_sensori" });
  });

  it("multiEnum in a module: at least one LED side", () => {
    const base = { prodotto: "pergola_bioclimatica", larghezza: 6000, sporgenza: 4000, altezza: 2500, led: true };
    expect(evaluate(cm, { ...base, led_lati: [] }).status).toBe("invalid");
    expect(evaluate(cm, base).missing).toEqual(["led_lati"]);
    expect(evaluate(cm, { ...base, led_lati: ["frontale", "laterale_sx"] }).status).toBe("valid");
  });

  it("bioclimatic: louvres forced, crank excluded, default motor applied", () => {
    const ev = evaluate(cm, { prodotto: "pergola_bioclimatica", larghezza: 6000, sporgenza: 4000, altezza: 2500 });
    expect(ev.status).toBe("valid");
    expect(ev.values).toMatchObject({ copertura: "lamelle_alluminio", comando: "motore_radio" });
    // A pergola stands on its own unless said otherwise: two bays, six posts.
    expect(ev.formulas).toMatchObject({ campate: 2, montanti: 6, lamelle: 25 });
  });
});

describe("tende e pergole: visual description", () => {
  it("arm awning: cassette, arms by width, fabric, motor", () => {
    const v = describeVisual(cm, {
      prodotto: "tenda_bracci",
      larghezza: 6500,
      sporgenza: 3000,
      colore_telo: "rigato_blu",
    }) as VisualDescription;
    expect(v.complete).toBe(true);
    expect(v.parts.map((p) => p.id)).toEqual(["cassette", "arm[0]", "arm[1]", "arm[2]", "fabric", "motor"]);
    expect(v.parts.find((p) => p.id === "fabric")!.params).toEqual({
      width: 6500,
      projection: 3000,
      material: "acrilico",
      color: "rigato_blu",
      style: "tenda_bracci",
    });
  });

  it("freestanding pergola doubles the posts", () => {
    const v = describeVisual(cm, {
      prodotto: "pergola_tenda",
      larghezza: 8000,
      sporgenza: 4000,
      altezza: 2600,
      montaggio: "autoportante",
      colore_telo: "ecru",
    }) as VisualDescription;
    expect(v.parts.filter((p) => p.part === "post")).toHaveLength(6);
  });

  it("opens on a standing pergola: the proposed measures describe it whole (board G26)", () => {
    const v = describeVisual(cm, {}) as VisualDescription;
    expect(v.complete).toBe(true);
    expect(v.parts.filter((p) => p.part === "post")).toHaveLength(4);
    expect(v.parts.some((p) => p.part === "centre_post")).toBe(true);
  });

  it("partial configuration: description is incomplete and says what is missing", () => {
    const v = describeVisual(cm, { prodotto: "pergola_tenda" }) as VisualDescription;
    expect(v.complete).toBe(false);
    expect(v.unresolved.length).toBeGreaterThan(0);
  });
});
