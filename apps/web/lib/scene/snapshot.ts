import type { ArcRotateCamera as Camera } from "@babylonjs/core/Cameras/arcRotateCamera";
import type { SceneSpec } from "@cpq-platform/engine";
import { framing } from "./realise";

/** The picture's size: 4:3, sharp on an A4 page at about 12 cm wide. */
export const SNAPSHOT = { width: 1200, height: 900 } as const;

/**
 * A picture of the product as the scene draws it, for the quote's PDF (F3.10.7): from the library's first view (the
 * angle the person started at), framed on the whole product, whatever the person has turned or zoomed to since. A
 * camera of its own takes it, so the view on screen does not move. Gives a PNG as a data URL.
 */
export async function snapshot(
  camera: Camera,
  spec: SceneSpec,
  view: { alpha: number; beta: number },
): Promise<string> {
  const [{ ArcRotateCamera }, { Vector3 }, { CreateScreenshotUsingRenderTargetAsync }] = await Promise.all([
    import("@babylonjs/core/Cameras/arcRotateCamera"),
    import("@babylonjs/core/Maths/math.vector"),
    import("@babylonjs/core/Misc/screenshotTools.pure"),
  ]);
  const scene = camera.getScene();
  const f = framing(spec);
  // The framing fits a view a fifth wider than tall: a 4:3 picture stands a little farther back, as the screen does.
  const reach = Math.max(1, (1.2 * SNAPSHOT.height) / SNAPSHOT.width);
  const shot = new ArcRotateCamera(
    "snapshot",
    view.alpha,
    view.beta,
    f.radius * reach,
    new Vector3(...f.target),
    scene,
  );
  shot.fov = camera.fov;
  shot.minZ = camera.minZ;
  shot.maxZ = camera.maxZ;
  try {
    return await CreateScreenshotUsingRenderTargetAsync(camera.getEngine(), shot, { ...SNAPSHOT }, "image/png", 4);
  } finally {
    shot.dispose();
  }
}
