import { describe, expect, it } from "vitest";
import { pb300Model } from "../sectors/pb300.ts";
import { windowModel } from "../sectors/window.ts";
import { compile, offeredOptions, previewChoice } from "../src/engine.ts";
import { roundTrip } from "./helpers.ts";

const window = compile(roundTrip(windowModel));
const pergola = compile(roundTrip(pb300Model));

describe("offeredOptions: only what the earlier choices leave open", () => {
  it("offers only the profiles of the material, proposed or chosen", () => {
    expect(offeredOptions(window, {}).profilo).toEqual(["pvc_70", "pvc_82"]);
    expect(offeredOptions(window, { materiale: "pvc" }).profilo).toEqual(["pvc_70", "pvc_82"]);
    expect(offeredOptions(window, { materiale: "legno_alluminio" }).profilo).toEqual(["legal_90"]);
  });

  it("leaves one way of opening for a fixed or a tilting window: nothing to ask", () => {
    expect(offeredOptions(window, { tipologia: "fisso" }).apertura).toEqual(["fissa"]);
    expect(offeredOptions(window, { tipologia: "vasistas" }).apertura).toEqual(["ribalta"]);
  });

  it("keeps offering every material once a profile is chosen: the profile gives way", () => {
    const sel = { materiale: "pvc", profilo: "pvc_70" };
    expect(offeredOptions(window, sel).materiale).toHaveLength(4);
    const p = previewChoice(window, sel, "materiale", "legno");
    expect(p?.gaveWay).toEqual(["profilo"]);
    expect(p?.selections.profilo).toBeUndefined();
  });

  it("keeps offering what only a measure rules out", () => {
    expect(offeredOptions(pergola, { larghezza: 4000 }).installazione).toContain("incasso");
  });
});
