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
import { CreateLathe } from "@babylonjs/core/Meshes/Builders/latheBuilder";
import { ExtrudeShapeCustom } from "@babylonjs/core/Meshes/Builders/shapeBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Mesh as MeshClass } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Observer } from "@babylonjs/core/Misc/observable";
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

/**
 * A rectangular frame `w` × `h` whose cross-section is `section` ([inset from the outer edge, z], a closed outline),
 * mitred at the corners like a welded window profile. Each side is its own surface, so the mitre stays a sharp line;
 * along the section, faces less than 45° apart share their normal, so a rounded edge looks round.
 */
/** The item at `i`, counting round the list: an outline closes on itself. */
const around = <T>(xs: readonly T[], i: number): T => xs[((i % xs.length) + xs.length) % xs.length] as T;

function ringMesh(name: string, scene: Scene, w: number, h: number, section: [number, number][]) {
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const;
  const at = (k: number, [u, z]: [number, number]) => {
    const [sx, sy] = around(corners, k);
    return new Vector3(sx * (w / 2 - u), sy * (h / 2 - u), z);
  };
  const n = section.length;
  const cu = section.reduce((a, p) => a + p[0], 0) / n;
  const cz = section.reduce((a, p) => a + p[1], 0) / n;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (let k = 0; k < 4; k++) {
    // This side's face normals, one per segment of the outline, pointing away from the outline's middle.
    const middle = at(k, [cu, cz])
      .add(at(k + 1, [cu, cz]))
      .scale(0.5);
    const faces = section.map((p, s) => {
      const q = around(section, s + 1);
      const a0 = at(k, p);
      const a1 = at(k + 1, p);
      const b0 = at(k, q);
      const normal = Vector3.Cross(a1.subtract(a0), b0.subtract(a0)).normalize();
      const centre = a0.add(at(k + 1, q)).scale(0.5);
      return Vector3.Dot(normal, centre.subtract(middle)) < 0 ? normal.scale(-1) : normal;
    });
    const smooth = (own: Vector3, other: Vector3) =>
      Vector3.Dot(own, other) > Math.cos(Math.PI / 4) ? own.add(other).normalize() : own;
    section.forEach((p, s) => {
      const q = around(section, s + 1);
      const own = around(faces, s);
      const before = smooth(own, around(faces, s - 1));
      const after = smooth(own, around(faces, s + 1));
      const base = positions.length / 3;
      for (const [v, nv] of [
        [at(k, p), before],
        [at(k + 1, p), before],
        [at(k + 1, q), after],
        [at(k, q), after],
      ] as const) {
        positions.push(v.x, v.y, v.z);
        normals.push(nv.x, nv.y, nv.z);
      }
      // Wound so the face looks along its normal.
      const flip = Vector3.Dot(Vector3.Cross(at(k + 1, p).subtract(at(k, p)), at(k, q).subtract(at(k, p))), own) > 0;
      indices.push(
        ...(flip
          ? [base, base + 2, base + 1, base, base + 3, base + 2]
          : [base, base + 1, base + 2, base, base + 2, base + 3]),
      );
    });
  }
  const mesh = new MeshClass(name, scene);
  const data = new VertexData();
  data.positions = positions;
  data.normals = normals;
  data.indices = indices;
  data.applyToMesh(mesh);
  return mesh;
}

function shapeOf(scene: Scene, m: SceneSpec["meshes"][number]): Mesh {
  const section = m.section;
  if (m.shape === "ring" && section && section.length > 2) return ringMesh(m.key, scene, m.size[0], m.size[1], section);
  if (m.shape === "lathe" && section && section.length > 1)
    return CreateLathe(m.key, { shape: section.map(([r, y]) => new Vector3(r, y, 0)), tessellation: 32 }, scene);
  if (m.shape === "sweep" && section && section.length > 2 && m.path && m.path.length > 1) {
    const scale = m.pathScale;
    return ExtrudeShapeCustom(
      m.key,
      {
        shape: section.map(([x, y]) => new Vector3(x, y, 0)),
        path: m.path.map(([x, y, z]) => new Vector3(x, y, z)),
        // A section that shrinks to the last point rounds the end off, as on a lever.
        scaleFunction: (i: number) => scale?.[i] ?? 1,
        rotationFunction: () => 0,
        closeShape: true,
        cap: MeshClass.CAP_ALL,
      },
      scene,
    );
  }
  if (m.shape === "cylinder")
    return CreateCylinder(m.key, { diameter: m.size[0], height: m.size[1], tessellation: 24 }, scene);
  return CreateBox(m.key, { width: m.size[0], height: m.size[1], depth: m.size[2] }, scene);
}

/**
 * Where to look and how close, to show the pieces the library ties to the choices being made (`spec.focus`): the
 * pieces' bounds, seen from about twice their size. Null when none of the choices has pieces in this scene.
 */
export function focusOn(spec: SceneSpec, attributes: readonly string[]) {
  const tags = new Set(attributes.flatMap((a) => spec.focus?.[a] ?? []));
  const pieces = spec.meshes.filter((m) => m.tag !== undefined && tags.has(m.tag) && !m.pending);
  if (pieces.length === 0) return null;
  const lo = (i: 0 | 1 | 2) => Math.min(...pieces.map((m) => m.at[i] - m.size[i] / 2));
  const hi = (i: 0 | 1 | 2) => Math.max(...pieces.map((m) => m.at[i] + m.size[i] / 2));
  const size = Math.max(hi(0) - lo(0), hi(1) - lo(1), 0.08);
  return {
    target: [(lo(0) + hi(0)) / 2, (lo(1) + hi(1)) / 2, (lo(2) + hi(2)) / 2] as [number, number, number],
    radius: Math.max(size * 2.4, 0.3),
  };
}

export interface Realised {
  /** Draws the next spec in place of the current one; `changed` mesh keys get the accent outline. */
  update: (spec: SceneSpec, changed: string[]) => void;
  /** Puts the moving pieces between closed (0) and open (1), as the library's `open` poses say. */
  open: (amount: number) => void;
  dispose: () => void;
}

/** Puts the spec in the scene and keeps it there until `update` or `dispose`. */
export function realise(scene: Scene, studio: Studio | null, spec: SceneSpec, accent: string): Realised {
  let meshes: Mesh[] = [];
  // Materials outlive a draw: one described the same way is the one already made, its shaders compiled and its
  // images loaded. Made again on every choice, the wall went blank until its plaster loaded (Luca, 2026-12-22).
  let materials = new Map<string, PBRMaterial>();
  // Each moving piece hangs from a node on its pivot: opening turns and slides the node.
  let hinges: { node: TransformNode; move: NonNullable<SceneSpec["meshes"][number]["open"]> }[] = [];
  // A new spec is built hidden next to the one shown, and takes its place in one frame once all of it can be drawn.
  let swap: { meshes: Mesh[]; hinges: typeof hinges; done: () => void } | null = null;
  let waiting: Observer<Scene> | null = null;
  let amount = 0;
  const pose = (list = hinges) => {
    for (const { node, move } of list) {
      node.rotation = Vector3.Zero();
      node.rotation[move.axis] = move.angle * DEG * amount;
      node.position = new Vector3(
        move.pivot[0] + move.slide[0] * amount,
        move.pivot[1] + move.slide[1] * amount,
        move.pivot[2] + move.slide[2] * amount,
      );
    }
  };
  const accentColor = Color3.FromHexString(accent).toColor4(1);

  const drop = (list: Mesh[], nodes: typeof hinges) => {
    for (const mesh of list) mesh.dispose();
    for (const { node } of nodes) node.dispose();
  };
  const stopWaiting = () => {
    if (waiting) scene.onBeforeRenderObservable.remove(waiting);
    waiting = null;
  };
  const clear = () => {
    stopWaiting();
    if (swap) drop(swap.meshes, swap.hinges);
    swap = null;
    drop(meshes, hinges);
    for (const mat of materials.values()) mat.dispose(true, true);
    meshes = [];
    materials = new Map();
    hinges = [];
  };

  const draw = (next: SceneSpec, changed: string[]) => {
    // A spec still being readied gives way to the newer one, unseen.
    stopWaiting();
    if (swap) drop(swap.meshes, swap.hinges);
    swap = null;
    const made = new Map<string, PBRMaterial>();
    for (const [key, m] of Object.entries(next.materials)) {
      const id = `mat-${key}:${JSON.stringify(m)}`;
      made.set(key, materials.get(id) ?? material(scene, id, m));
    }
    const ids = new Map([...made.values()].map((mat) => [mat.name, mat]));
    const fresh: Mesh[] = [];
    const freshHinges: typeof hinges = [];
    const marked = new Set(changed);
    const casters: Mesh[] = [];
    for (const m of next.meshes) {
      // An anchor is a place for the camera to come to, not something to draw.
      if (m.anchor) continue;
      const mesh = shapeOf(scene, m);
      mesh.isVisible = false;
      mesh.position = new Vector3(m.at[0], m.at[1], m.at[2]);
      mesh.rotation = new Vector3(m.rot[0] * DEG, m.rot[1] * DEG, m.rot[2] * DEG);
      const mat = made.get(m.material);
      if (mat) mesh.material = mat;
      const spec = next.materials[m.material];
      if (spec?.texture) worldUVs(mesh, spec.texture.tileMm / 1000, spec.unlit === true);
      if (m.open && (m.open.angle !== 0 || m.open.slide.some((v) => v !== 0))) {
        const node = new TransformNode(`${m.key}-pivot`, scene);
        node.position = new Vector3(...m.open.pivot);
        mesh.parent = node;
        mesh.position = mesh.position.subtract(node.position);
        freshHinges.push({ node, move: m.open });
      }
      fresh.push(mesh);
      if (m.pending) {
        mesh.enableEdgesRendering();
        mesh.edgesWidth = 2;
        mesh.edgesColor = Color3.FromHexString("#5B6B7F").toColor4(1);
      } else if (m.node !== "backdrop" || m.shadow) casters.push(mesh);
      // In a room (a library with its own view), the sun's shadow falls on the wall, the sill and the product itself.
      if (next.view && !m.pending) mesh.receiveShadows = true;
      // What changed with the last choice: an outline in the accent (board G26). Not in a room: there the pieces are
      // drawn to the millimetre, every crease would light up and the window flash blue (Luca, 2026-12-22); the camera
      // gliding to the piece being chosen says what changed instead.
      if (marked.has(m.key) && !next.view) {
        mesh.enableEdgesRendering();
        mesh.edgesWidth = 3;
        mesh.edgesColor = accentColor;
      }
    }
    pose(freshHinges);
    // Only what stands on the floor gets a contact shadow: a roof is not a sofa.
    const grounded = next.meshes.filter(
      (m) => m.node !== "backdrop" && !m.anchor && !m.pending && m.at[1] - m.size[1] / 2 < 0.01,
    );
    const done = () => {
      stopWaiting();
      swap = null;
      drop(meshes, hinges);
      for (const mesh of fresh) mesh.isVisible = true;
      meshes = fresh;
      hinges = freshHinges;
      for (const [id, mat] of materials) if (!ids.has(id)) mat.dispose(true, true);
      materials = ids;
      studio?.castShadows(casters);
      studio?.contactShadow(grounded.map((m) => ({ x: m.at[0], z: m.at[2], width: m.size[0], depth: m.size[2] })));
    };
    swap = { meshes: fresh, hinges: freshHinges, done };
    // Ready when every piece's shaders are compiled and its images loaded; at most half a second, then shown anyway.
    let frames = 0;
    const ready = () => fresh.every((mesh) => mesh.isReady(true));
    if (ready()) done();
    else
      waiting = scene.onBeforeRenderObservable.add(() => {
        frames += 1;
        if (frames > 30 || ready()) done();
      });
  };

  // The lights come from the side the library first shows: a window seen from the room is lit from the room.
  studio?.turn(spec.view ? spec.view.yaw * DEG : 0);
  draw(spec, []);
  return {
    update: draw,
    open: (next) => {
      amount = next;
      pose();
      if (swap) pose(swap.hinges);
    },
    dispose: () => {
      clear();
      studio?.contactShadow([]);
    },
  };
}

/** Where the camera looks and how far it stands, from the scene's bounds. */
export function framing(spec: SceneSpec) {
  // The product, not the wall behind it.
  const parts = spec.meshes.filter((m) => m.node !== "backdrop" && !m.anchor);
  if (parts.length === 0) return { target: [0, 1, 0] as [number, number, number], radius: 8 };
  const lo = (i: 0 | 1 | 2) => Math.min(...parts.map((m) => m.at[i] - m.size[i] / 2));
  const hi = (i: 0 | 1 | 2) => Math.max(...parts.map((m) => m.at[i] + m.size[i] / 2));
  const size = Math.max(hi(0) - lo(0), hi(1) - lo(1), hi(2) - lo(2), 0.5);
  return {
    // A product standing on the floor is looked at low, a third of its height up; one in a wall (a library with its
    // own view) in its middle.
    target: [(lo(0) + hi(0)) / 2, spec.view ? (lo(1) + hi(1)) / 2 : (hi(1) - lo(1)) * 0.36, (lo(2) + hi(2)) / 2] as [
      number,
      number,
      number,
    ],
    // A library can bring the camera closer than the product's own size asks (a window in its wall).
    radius: (size * 2.05) / (spec.view?.zoom ?? 1),
  };
}
