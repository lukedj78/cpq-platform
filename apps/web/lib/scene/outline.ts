import type { SceneSpec } from "@cpq-platform/engine";

type SceneMesh = SceneSpec["meshes"][number];

/** How a piece is outlined, if at all. */
export type Outline = { kind: "pending" | "changed"; width: number; color: string } | null;

/** The grey line around a piece that still waits for a choice. */
export const PENDING_EDGE = "#5B6B7F";

/**
 * Outlines say "this waits for a choice" or "this is what you just changed" on a schematic scene, drawn in boxes.
 * In a room (a library with its own view) the pieces are drawn to the millimetre: an outline would trace every
 * crease, the window would turn into a blue-grey silhouette (Luca, 2026-12-22, with «Soglia ribassata» on) and stay
 * that way while a choice is open. There a piece waiting for a choice is only its translucent ghost, and the camera
 * gliding to the piece being chosen says what changed.
 */
export function outline(mesh: SceneMesh, spec: Pick<SceneSpec, "view">, changed: ReadonlySet<string>): Outline {
  if (spec.view) return null;
  if (mesh.pending) return { kind: "pending", width: 2, color: PENDING_EDGE };
  if (changed.has(mesh.key)) return { kind: "changed", width: 3, color: "" };
  return null;
}
