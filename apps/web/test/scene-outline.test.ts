import { buildScene, compile, describeVisual, PartLibrarySchema, type VisualDescription } from "@cpq-platform/engine";
import { builtInPacks } from "@cpq-platform/engine/packs";
import { describe, expect, it } from "vitest";
import { outline } from "../lib/scene/outline";

const need = <T>(x: T | undefined, what: string): T => {
  if (x === undefined) throw new Error(`missing ${what}`);
  return x;
};

// Every built-in product drawn in 3D, with each of its on/off options in every combination.
const products = builtInPacks.flatMap((pack) => {
  const manifest = JSON.parse(need(pack.files["pack.json"], "pack.json")) as {
    products: { id: string; model: string; parts?: string }[];
  };
  return manifest.products
    .filter((p) => p.parts)
    .map((p) => {
      const model = JSON.parse(need(pack.files[p.model], p.model));
      return {
        id: `${pack.id}/${p.id}`,
        cm: compile(model),
        library: PartLibrarySchema.parse(JSON.parse(need(pack.files[p.parts ?? ""], "parts"))),
        toggles: (model.attributes as { id: string; type: string }[])
          .filter((a) => a.type === "boolean")
          .map((a) => a.id),
      };
    });
});

function* combinations(ids: string[]): Generator<Record<string, boolean>> {
  for (let mask = 0; mask < 1 << ids.length; mask++)
    yield Object.fromEntries(ids.map((id, i) => [id, (mask & (1 << i)) !== 0]));
}

describe("outlines on the 3D", () => {
  it("never outlines a piece in a room, whatever is switched on or off", () => {
    const rooms = products.filter((p) => p.library.view);
    expect(rooms.map((p) => p.id)).toContain("serramenti/finestra");
    for (const p of rooms)
      for (const on of combinations(p.toggles)) {
        const d = describeVisual(p.cm, on);
        if ("error" in d) continue;
        const s = buildScene(d as VisualDescription, p.library);
        const drawn = s.meshes.filter((m) => outline(m, s, new Set(s.meshes.map((x) => x.key))));
        expect(
          drawn.map((m) => m.key),
          `${p.id} ${JSON.stringify(on)}`,
        ).toEqual([]);
      }
  });

  it("draws a window still waiting for its height as a ghost, not a silhouette («Soglia ribassata»)", () => {
    const w = need(
      products.find((p) => p.id === "serramenti/finestra"),
      "finestra",
    );
    const d = describeVisual(w.cm, { soglia_ribassata: true, zanzariera: true });
    if ("error" in d) throw new Error(d.error);
    const s = buildScene(d as VisualDescription, w.library);
    const frame = s.meshes.filter((m) => m.part === "frame");
    expect(frame.length).toBeGreaterThan(0);
    expect(frame.every((m) => m.pending)).toBe(true);
    expect(frame.map((m) => outline(m, s, new Set()))).toEqual(frame.map(() => null));
    expect(s.materials.pending?.alpha).toBeLessThan(1);
  });

  it("still outlines what waits for a choice on a schematic scene", () => {
    const p = need(
      products.find((x) => x.id === "tende-pergole/tenda_pergola"),
      "pergola",
    );
    expect(p.library.view).toBeUndefined();
    const d = describeVisual(p.cm, {
      prodotto: "pergola_tenda",
      montaggio: "parete",
      larghezza: 6000,
      sporgenza: 4000,
      altezza: 2600,
    });
    if ("error" in d) throw new Error(d.error);
    const s = buildScene(d as VisualDescription, p.library);
    const pending = s.meshes.filter((m) => m.pending).map((m) => outline(m, s, new Set()));
    expect(pending.length).toBeGreaterThan(0);
    expect(pending.every((o) => o?.kind === "pending")).toBe(true);
  });
});
