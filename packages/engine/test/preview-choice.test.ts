import { describe, expect, it } from "vitest";
import { pb300Model, pb300PriceList } from "../sectors/pb300.ts";
import { compile, evaluate, previewChoice } from "../src/engine.ts";
import { price } from "../src/price.ts";
import { roundTrip } from "./helpers.ts";

const cm = compile(roundTrip(pb300Model));
const lists = [roundTrip(pb300PriceList)];
const today = { date: "2026-12-21" };

describe("previewChoice: what a choice would change (board G27)", () => {
  it("changes nothing else when the choice fits", () => {
    const p = previewChoice(cm, { larghezza: 4000, installazione: "autoportante" }, "installazione", "addossata");
    expect(p).toEqual({
      selections: { larghezza: 4000, installazione: "addossata" },
      gaveWay: [],
      changes: [{ attr: "installazione", from: "autoportante", to: "addossata" }],
    });
  });

  it("moves a measure in the way to the nearest one allowed, and says what follows from it", () => {
    const before = { larghezza: 4000, profondita: 3500, installazione: "autoportante" };
    const p = previewChoice(cm, before, "installazione", "incasso");
    expect(p?.selections).toEqual({ larghezza: 3000, profondita: 3500, installazione: "incasso" });
    expect(p?.gaveWay).toEqual(["larghezza"]);
    expect(p?.changes).toEqual([
      { attr: "installazione", from: "autoportante", to: "incasso" },
      { attr: "larghezza", from: 4000, to: 3000 },
      { attr: "montante_centrale", from: true, to: false },
    ]);
    expect(p?.because?.message).toBe("A incasso arriva a 3.000 mm di larghezza");
    expect(evaluate(cm, p!.selections).status).toBe("valid");
    const q = price(cm, lists, p!.selections, today);
    expect(q.ok && q.net).toBe("799200");
  });

  it("does the same with a measure the model proposed", () => {
    const p = previewChoice(cm, {}, "installazione", "incasso");
    expect(p?.selections).toEqual({ installazione: "incasso", larghezza: 3000 });
    expect(p?.gaveWay).toEqual(["larghezza"]);
    expect(p?.because?.message).toBe("A incasso arriva a 3.000 mm di larghezza");
  });

  it("gives the same answer whatever the order of the selections, and leaves them as they were", () => {
    const a = { larghezza: 4000, profondita: 3500, installazione: "autoportante" };
    const b = { installazione: "autoportante", profondita: 3500, larghezza: 4000 };
    const pa = previewChoice(cm, a, "installazione", "incasso");
    const pb = previewChoice(cm, b, "installazione", "incasso");
    expect(pa).toEqual(pb);
    expect(a.larghezza).toBe(4000);
  });

  it("never leaves a contradiction, and always makes the choice asked for", () => {
    const sel = { larghezza: 5200, profondita: 4000, montante_centrale: true, colore: "ral_7016" };
    for (const a of pb300Model.attributes) {
      if (a.type !== "enum") continue;
      for (const o of a.options) {
        const p = previewChoice(cm, sel, a.id, o.id);
        expect(p?.selections[a.id]).toBe(o.id);
        expect(evaluate(cm, p!.selections).violations).toEqual([]);
      }
    }
  });

  it("is null for what can never be chosen", () => {
    expect(previewChoice(cm, {}, "installazione", "sospesa")).toBeNull();
    expect(previewChoice(cm, {}, "nope", true)).toBeNull();
  });
});
