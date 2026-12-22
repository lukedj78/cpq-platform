import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compile } from "../src/engine.ts";
import { buildScene, PartLibrarySchema } from "../src/scene.ts";
import { describeVisual, type VisualDescription } from "../src/visual.ts";

const dir = new URL("../sectors/json/serramenti/", import.meta.url).pathname;
const files = Object.fromEntries(readdirSync(dir).map((f) => [f, readFileSync(dir + f, "utf8")]));
const cm = compile(JSON.parse(files["finestra.model.json"]!));
const library = PartLibrarySchema.parse(JSON.parse(files["finestra.parts.json"]!));

describe("serramenti: the window in 3D", () => {
  it("draws a two-sash window: frame, both sashes with their handles, the glass", () => {
    const d = describeVisual(cm, {
      tipologia: "due_ante",
      materiale: "pvc",
      profilo: "pvc_70",
      larghezza: 1200,
      altezza: 1400,
      apertura: "anta_ribalta",
      maniglia: "standard",
      colore_esterno: "grigio_7016",
    });
    if ("error" in d) throw new Error(d.error);
    const s = buildScene(d as VisualDescription, library);
    expect(s.missing).toEqual([]);
    expect(s.unknownMaterials).toEqual([]);
    const count = (part: string, shape?: string) =>
      s.meshes.filter((m) => m.part === part && (!shape || m.shape === shape)).length;
    // The frame is one mitred profile; each sash a profile, a glazing bead, a gasket and a spacer bar.
    expect(count("frame")).toBe(1);
    expect(count("sash", "ring")).toBe(8);
    expect(count("sash", "box")).toBe(5); // two panes per sash, and the cover strip on the main one
    expect(count("sash", "lathe")).toBe(5); // two hinges per sash, and the handle's neck
    expect(count("sash", "sweep")).toBe(2); // the handle's plate and lever, on the main sash only
    expect(count("glazing")).toBe(0); // the glass is in the sashes
    expect(s.meshes.find((m) => m.part === "frame")?.material).toBe(s.meshes.find((m) => m.part === "sash")?.material);
    expect(s.bounds.max[0] - s.bounds.min[0]).toBeCloseTo(1.2, 3);
    expect(s.bounds.max[1] - s.bounds.min[1]).toBeCloseTo(1.4, 3);
  });

  it("puts the glass in the frame of a fixed light", () => {
    const d = describeVisual(cm, { tipologia: "fisso", materiale: "pvc", larghezza: 800, altezza: 1000 });
    if ("error" in d) throw new Error(d.error);
    const s = buildScene(d as VisualDescription, library);
    expect(s.meshes.filter((m) => m.part === "sash")).toEqual([]);
    expect(s.meshes.filter((m) => m.part === "glazing" && m.material === "glass").length).toBe(2);
  });

  const scene = (altezza: number) => {
    const d = describeVisual(cm, { tipologia: "due_ante", materiale: "pvc", larghezza: 1400, altezza });
    if ("error" in d) throw new Error(d.error);
    return buildScene(d as VisualDescription, library);
  };
  const backdrop = (s: ReturnType<typeof buildScene>) => s.meshes.filter((m) => m.node === "backdrop");

  it("sets a window in a room, 900 mm above the floor, seen from inside at eye height", () => {
    const s = scene(1400);
    const floor = backdrop(s).find((m) => m.material === "floor_oak");
    expect(floor && floor.at[1] + floor.size[1] / 2).toBeCloseTo(-0.9, 3);
    expect(backdrop(s).some((m) => m.material === "sill_stone")).toBe(true);
    expect(s.view).toEqual({ yaw: 166, pitch: 6 });
    // Every surface the scenery names is one the viewer serves.
    for (const m of Object.values(s.materials))
      if (m.texture) expect(["plaster", "oak_floor", "pavement", "garden_view"]).toContain(m.texture.name);
  });

  it("stands a French window (2 m or more) on the floor: no wall under it, no sill", () => {
    const s = scene(2200);
    const floor = backdrop(s).find((m) => m.material === "floor_oak");
    expect(floor && floor.at[1] + floor.size[1] / 2).toBeCloseTo(0, 3);
    expect(backdrop(s).some((m) => m.material === "sill_stone")).toBe(false);
    // Under the opening there is nothing but the floor.
    const under = backdrop(s).filter((m) => m.material === "wall_room" && m.at[1] < 0);
    expect(under).toEqual([]);
  });
});
