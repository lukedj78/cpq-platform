// Draws a SceneSpec with Babylon.js (ADR 0018). Babylon only draws what the spec says: the engine
// decided every part, size and material; here there is no rule, no price and no selection.
import "@babylonjs/core/Rendering/edgesRenderer";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import type { MaterialSpec, SceneSpec } from "@cpq-platform/engine";
import type { Studio } from "@cpq-platform/ui/components/viewer-3d-studio";

const DEG = Math.PI / 180;

/**
 * The scenery surfaces the platform serves (apps/web/public/scene/textures, CC0, sources beside them), and whether
 * each has a normal map for its grain. A library names one in a material's `texture`; an unknown name draws the
 * colour alone.
 */
const SURFACES: Record<string, { normal: boolean }> = {
  plaster: { normal: true },
  oak_floor: { normal: true },
  pavement: { normal: true },
  garden_view: { normal: false },
};
const surface = (scene: Scene, file: string) => {
  const texture = new Texture(`/scene/textures/${file}.jpg`, scene);
  texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE;
  return texture;
};

/**
 * Texture coordinates from the world, in tiles: a surface runs on from one box to the next without a seam, and a
 * tile keeps its size on a long wall and a short one. Each face takes the two axes it lies along.
 */
function worldUVs(mesh: Mesh, tileM: number, fit: boolean) {
  mesh.computeWorldMatrix(true);
  const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
  const normals = mesh.getVerticesData(VertexBuffer.NormalKind);
  if (!positions || !normals) return;
  const world = mesh.getWorldMatrix();
  // A picture (the view out of a window) fits its face once instead of repeating.
  const { minimumWorld: minimum, maximumWorld: maximum } = mesh.getBoundingInfo().boundingBox;
  const span = maximum.subtract(minimum);
  const along = (p: Vector3, axis: "x" | "y" | "z") =>
    fit ? (p[axis] - minimum[axis]) / Math.max(span[axis], 1e-6) : p[axis] / tileM;
  const uvs: number[] = [];
  for (let v = 0; v < positions.length / 3; v++) {
    const p = Vector3.TransformCoordinates(Vector3.FromArray(positions, v * 3), world);
    const n = Vector3.TransformNormal(Vector3.FromArray(normals, v * 3), world);
    const [ax, ay, az] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    if (ay >= ax && ay >= az) uvs.push(along(p, "x"), along(p, "z"));
    else if (ax >= az) uvs.push(along(p, "z"), along(p, "y"));
    else uvs.push(along(p, "x"), along(p, "y"));
  }
  mesh.setVerticesData(VertexBuffer.UVKind, uvs);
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
  const known = m.texture ? SURFACES[m.texture.name] : undefined;
  if (m.texture && known) {
    // The image is a pale surface: the colour tints it, so one plaster serves a white room and an ochre facade.
    mat.albedoTexture = surface(scene, m.texture.name);
    if (known.normal) {
      mat.bumpTexture = surface(scene, `${m.texture.name}_normal`);
      mat.bumpTexture.level = 0.8;
    }
  }
  if (m.unlit) mat.unlit = true;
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
      const spec = next.materials[m.material];
      if (spec?.texture) worldUVs(mesh, spec.texture.tileMm / 1000, spec.unlit === true);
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

  // The lights come from the side the library first shows: a window seen from the room is lit from the room.
  studio?.turn(spec.view ? spec.view.yaw * DEG : 0);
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
