/**
 * Realises a SceneSpec with Babylon.js and ui-agent's viewer-3d studio (lights, tone mapping,
 * contact shadow). Babylon only draws what the spec says: no rule, no price, no selection here.
 * Usage: page.html#<scene name>[&highlight=<other scene name>]
 */
import "@babylonjs/core/Rendering/edgesRenderer";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Engine } from "@babylonjs/core/Engines/engine";
import { HighlightLayer } from "@babylonjs/core/Layers/highlightLayer";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Scene } from "@babylonjs/core/scene";
import type { MaterialSpec, SceneSpec } from "./scene.ts";
import { diffScenes } from "./scene.ts";
import { createStudio } from "./viewer-3d-studio.ts";

declare global {
  interface Window {
    __ready?: boolean;
    __snapshot?: () => string;
  }
}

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
    const t = new DynamicTexture(`${name}-stripes`, { width: 256, height: 256 }, scene, false);
    const ctx = t.getContext();
    ctx.fillStyle = m.color;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = m.stripes.color;
    ctx.fillRect(0, 128, 256, 128);
    t.update();
    // Box faces are mapped 0..1 each: about one stripe pair every `everyMm` on a ~5 m cloth.
    t.uScale = t.vScale = 5000 / m.stripes.everyMm / 2;
    mat.albedoTexture = t;
    mat.albedoColor = Color3.White();
  }
  return mat;
}

async function main() {
  const { scenes } = (await (await fetch("scenes.json")).json()) as { scenes: Record<string, { scene: SceneSpec }> };
  const params = new URLSearchParams(location.hash.slice(1));
  const name = [...params.keys()][0] ?? "bioclimatica";
  const spec = scenes[name].scene;
  const before = params.get("highlight");

  const canvas = document.querySelector("canvas")!;
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true, premultipliedAlpha: true }, true);
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true; // x to the right seen from the front, z out of the wall
  const studio = createStudio(scene);

  const mats = new Map(Object.entries(spec.materials).map(([k, m]) => [k, material(scene, k, m)]));
  const meshes = new Map<string, Mesh>();
  const casters: Mesh[] = [];
  for (const m of spec.meshes) {
    const mesh =
      m.shape === "box"
        ? CreateBox(m.key, { width: m.size[0], height: m.size[1], depth: m.size[2] }, scene)
        : CreateCylinder(m.key, { diameter: m.size[0], height: m.size[1], tessellation: 24 }, scene);
    mesh.position = new Vector3(m.at[0], m.at[1], m.at[2]);
    const rad = Math.PI / 180;
    mesh.rotation = new Vector3(m.rot[0] * rad, m.rot[1] * rad, m.rot[2] * rad);
    mesh.material = mats.get(m.material)!;
    meshes.set(m.key, mesh);
    if (m.node !== "backdrop" && !m.pending) casters.push(mesh);
    if (m.pending) {
      mesh.enableEdgesRendering();
      mesh.edgesWidth = 2;
      mesh.edgesColor = Color3.FromHexString("#5B6B7F").toColor4(1);
    }
  }
  studio.castShadows(casters);
  const { min, max } = spec.bounds;
  // Only what touches the floor gets a contact shadow: posts, closures. A roof is not a sofa.
  const grounded = spec.meshes.filter((m) => m.node !== "backdrop" && !m.pending && m.at[1] - m.size[1] / 2 < 0.01);
  studio.contactShadow(grounded.map((m) => ({ x: m.at[0], z: m.at[2], width: m.size[0], depth: m.size[2] })));

  if (before) {
    const d = diffScenes(scenes[before].scene, spec);
    const hl = new HighlightLayer("changed", scene);
    for (const k of [...d.added]) hl.addMesh(meshes.get(k)!, Color3.FromHexString("#533AFD"));
  }

  const size = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  const target = new Vector3((min[0] + max[0]) / 2, (max[1] - min[1]) * 0.42, (min[2] + max[2]) / 2);
  const camera = new ArcRotateCamera("cam", Math.PI / 2 - 0.62, 1.12, size * 2.15, target, scene);
  camera.minZ = 0.05;
  camera.fov = 0.7;

  await scene.whenReadyAsync();
  for (let k = 0; k < 4; k++) scene.render();
  window.__snapshot = () => canvas.toDataURL("image/png");
  window.__ready = true;
}

main();
