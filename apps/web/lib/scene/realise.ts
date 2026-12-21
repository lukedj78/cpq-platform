// Draws a SceneSpec with Babylon.js (ADR 0018). Babylon only draws what the spec says: the engine
// decided every part, size and material; here there is no rule, no price and no selection.
import "@babylonjs/core/Rendering/edgesRenderer";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import type { MaterialSpec, SceneSpec } from "@cpq-platform/engine";
import type { Studio } from "@cpq-platform/ui/components/viewer-3d-studio";

const DEG = Math.PI / 180;

function material(scene: Scene, name: string, m: MaterialSpec) {
  const mat = new PBRMaterial(name, scene);
  mat.albedoColor = Color3.FromHexString(m.color).toLinearSpace();
  mat.roughness = m.roughness ?? 0.6;
  mat.metallic = m.metallic ?? 0;
  if (m.alpha !== undefined) {
    mat.alpha = m.alpha;
    mat.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
  }
  if (m.emissive) {
    mat.emissiveColor = Color3.FromHexString(m.color);
    mat.emissiveIntensity = 2;
  }
  if (m.stripes) {
    const texture = new DynamicTexture(`${name}-stripes`, { width: 256, height: 256 }, scene, false);
    const context = texture.getContext();
    context.fillStyle = m.color;
    context.fillRect(0, 0, 256, 256);
    context.fillStyle = m.stripes.color;
    context.fillRect(0, 128, 256, 128);
    texture.update();
    texture.uScale = texture.vScale = 5000 / m.stripes.everyMm / 2;
    mat.albedoTexture = texture;
    mat.albedoColor = Color3.White();
  }
  return mat;
}

export interface Realised {
  /** Draws the next spec in place of the current one; `changed` mesh keys get the accent outline. */
  update: (spec: SceneSpec, changed: string[]) => void;
  dispose: () => void;
}

/** Puts the spec in the scene and keeps it there until `update` or `dispose`. */
export function realise(scene: Scene, studio: Studio | null, spec: SceneSpec, accent: string): Realised {
  let meshes: Mesh[] = [];
  let materials: PBRMaterial[] = [];
  const accentColor = Color3.FromHexString(accent).toColor4(1);

  const clear = () => {
    for (const mesh of meshes) mesh.dispose();
    for (const mat of materials) mat.dispose(true, true);
    meshes = [];
    materials = [];
  };

  const draw = (next: SceneSpec, changed: string[]) => {
    clear();
    const mats = new Map(Object.entries(next.materials).map(([key, m]) => [key, material(scene, `mat-${key}`, m)]));
    materials = [...mats.values()];
    const marked = new Set(changed);
    const casters: Mesh[] = [];
    for (const m of next.meshes) {
      const mesh =
        m.shape === "box"
          ? CreateBox(m.key, { width: m.size[0], height: m.size[1], depth: m.size[2] }, scene)
          : CreateCylinder(m.key, { diameter: m.size[0], height: m.size[1], tessellation: 24 }, scene);
      mesh.position = new Vector3(m.at[0], m.at[1], m.at[2]);
      mesh.rotation = new Vector3(m.rot[0] * DEG, m.rot[1] * DEG, m.rot[2] * DEG);
      const mat = mats.get(m.material);
      if (mat) mesh.material = mat;
      meshes.push(mesh);
      if (m.pending) {
        mesh.enableEdgesRendering();
        mesh.edgesWidth = 2;
        mesh.edgesColor = Color3.FromHexString("#5B6B7F").toColor4(1);
      } else if (m.node !== "backdrop") casters.push(mesh);
      if (marked.has(m.key)) {
        // What changed with the last choice: an outline in the accent (board G26).
        mesh.enableEdgesRendering();
        mesh.edgesWidth = 3;
        mesh.edgesColor = accentColor;
      }
    }
    studio?.castShadows(casters);
    // Only what stands on the floor gets a contact shadow: a roof is not a sofa.
    const grounded = next.meshes.filter((m) => m.node !== "backdrop" && !m.pending && m.at[1] - m.size[1] / 2 < 0.01);
    studio?.contactShadow(grounded.map((m) => ({ x: m.at[0], z: m.at[2], width: m.size[0], depth: m.size[2] })));
  };

  draw(spec, []);
  return {
    update: draw,
    dispose: () => {
      clear();
      studio?.contactShadow([]);
    },
  };
}

/** Where the camera looks and how far it stands, from the scene's bounds. */
export function framing(spec: SceneSpec) {
  // The product, not the wall behind it.
  const parts = spec.meshes.filter((m) => m.node !== "backdrop");
  if (parts.length === 0) return { target: [0, 1, 0] as [number, number, number], radius: 8 };
  const lo = (i: 0 | 1 | 2) => Math.min(...parts.map((m) => m.at[i] - m.size[i] / 2));
  const hi = (i: 0 | 1 | 2) => Math.max(...parts.map((m) => m.at[i] + m.size[i] / 2));
  const size = Math.max(hi(0) - lo(0), hi(1) - lo(1), hi(2) - lo(2), 0.5);
  return {
    target: [(lo(0) + hi(0)) / 2, (hi(1) - lo(1)) * 0.36, (lo(2) + hi(2)) / 2] as [number, number, number],
    radius: size * 2.05,
  };
}
