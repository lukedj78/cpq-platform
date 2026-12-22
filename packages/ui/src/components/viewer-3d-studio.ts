// A photo studio for a product in a Viewer3D: a key light that casts a soft shadow on an invisible floor, a fill
// light, a sky light, and reflections from a studio drawn in code (a pale dome and two softboxes), so metals and
// glossy covers have something to reflect without downloading an HDR image. Loaded by the viewer with import(),
// in the browser only.

import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { BackgroundMaterial } from '@babylonjs/core/Materials/Background/backgroundMaterial'
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration'
import type { Material } from '@babylonjs/core/Materials/material'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { ReflectionProbe } from '@babylonjs/core/Probes/reflectionProbe'
import type { Scene } from '@babylonjs/core/scene'

type Footprint = { x: number; z: number; width: number; depth: number }
/** Where a leg or a foot meets the floor: its centre and its radius, in metres. */
type Foot = { x: number; z: number; radius: number }

type Studio = {
  /** These meshes, and only these, cast the key light's shadow on the floor. */
  castShadows: (meshes: AbstractMesh[]) => void
  /**
   * A soft dark patch right under the model, where the light can't reach: what makes it sit on the floor rather
   * than float. The rectangles the model stands on, in metres (their centre and size across the floor); an empty
   * list takes it away.
   */
  /** A soft shadow on the floor under the model's footprints, and a dark spot under each foot so legs stand on it. */
  contactShadow: (footprints: Footprint[], feet?: Foot[]) => void
  /**
   * Turns the lights around the vertical axis with the side the product is first seen from, in radians from the
   * front: a window seen from the room is lit from the room.
   */
  turn: (yaw: number) => void
  dispose: () => void
}

function createStudio(scene: Scene): Studio {
  // The page shows through: the viewer's own surface is the background in every design.
  scene.clearColor = new Color4(0, 0, 0, 0)
  // Khronos' PBR Neutral tone mapping: highlights roll off softly and a cover keeps the colour of its swatch.
  const processing = scene.imageProcessingConfiguration
  processing.toneMappingEnabled = true
  processing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_KHR_PBR_NEUTRAL
  // Exposure and contrast at 1: the neutral curve already darkens the deep tones, so RAL 7016 stays a grey.
  processing.exposure = 1
  processing.contrast = 1

  const sky = new HemisphericLight('studio-sky', new Vector3(0, 1, 0), scene)
  sky.intensity = 0.45
  sky.groundColor = new Color3(0.32, 0.3, 0.28)

  // From above, left and in front, on the camera's side: the faces turned to the person are the lit ones (a window's
  // front, a pergola's posts), the shadow falls behind.
  const key = new DirectionalLight('studio-key', new Vector3(0.45, -1, -0.65), scene)
  key.position = new Vector3(-3, 6, 4)
  key.intensity = 2.1
  const fill = new DirectionalLight('studio-fill', new Vector3(-0.8, -0.4, 0.3), scene)
  fill.intensity = 0.55

  const shadows = new ShadowGenerator(2048, key)
  // Soft edges, as under a large softbox.
  shadows.useBlurExponentialShadowMap = true
  shadows.useKernelBlur = true
  shadows.blurKernel = 48
  shadows.depthScale = 60
  shadows.darkness = 0.55

  // The floor draws only the shadow, so it sits on any surface.
  const floor = CreateGround('studio-floor', { width: 14, height: 14 }, scene)
  const floorMaterial = new BackgroundMaterial('studio-floor', scene)
  floorMaterial.shadowOnly = true
  floorMaterial.primaryColor = new Color3(0, 0, 0)
  floor.material = floorMaterial
  floor.receiveShadows = true
  floor.isPickable = false

  // Reflections: a dome brighter above than below and two softboxes, seen only by the probe, rendered once.
  const dome = CreateSphere('studio-dome', { diameter: 40, segments: 16, sideOrientation: Mesh.BACKSIDE }, scene)
  const domeMaterial = new StandardMaterial('studio-dome', scene)
  domeMaterial.disableLighting = true
  if (typeof document !== 'undefined') {
    const gradient = new DynamicTexture('studio-gradient', { width: 4, height: 256 }, scene, false)
    const context = gradient.getContext()
    const fillStyle = context.createLinearGradient(0, 0, 0, 256)
    fillStyle.addColorStop(0, '#f4f2ee')
    fillStyle.addColorStop(0.5, '#a9a59e')
    fillStyle.addColorStop(1, '#3b3936')
    context.fillStyle = fillStyle
    context.fillRect(0, 0, 4, 256)
    gradient.update(false)
    domeMaterial.emissiveTexture = gradient
  } else domeMaterial.emissiveColor = new Color3(0.7, 0.7, 0.7)
  dome.material = domeMaterial
  const softboxMaterial = new StandardMaterial('studio-softbox', scene)
  softboxMaterial.disableLighting = true
  softboxMaterial.emissiveColor = new Color3(1, 1, 1)
  const boxes = [
    { position: new Vector3(-6, 6, -6), size: 6 },
    { position: new Vector3(7, 3, 2), size: 4 },
  ].map(({ position, size }, index) => {
    const box = CreatePlane(`studio-softbox-${index}`, { size, sideOrientation: Mesh.DOUBLESIDE }, scene)
    box.position = position
    box.lookAt(Vector3.Zero())
    box.material = softboxMaterial
    return box
  })
  const backdrop = [dome, ...boxes]
  for (const mesh of backdrop) {
    mesh.isVisible = false
    mesh.isPickable = false
  }
  const probe = new ReflectionProbe('studio-probe', 128, scene)
  probe.position = new Vector3(0, 1, 0)
  probe.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE
  probe.renderList?.push(...backdrop)
  // The backdrop shows itself to the probe only, for the one frame it renders.
  probe.cubeTexture.onBeforeRenderObservable.add(() => backdrop.forEach((mesh) => (mesh.isVisible = true)))
  probe.cubeTexture.onAfterRenderObservable.add(() => backdrop.forEach((mesh) => (mesh.isVisible = false)))
  scene.environmentTexture = probe.cubeTexture
  scene.environmentIntensity = 0.75

  // The probe's cube isn't pre-filtered: PBR materials blur it themselves by their roughness.
  const filter = (material: Material) => {
    if ('realTimeFiltering' in material) (material as Material & { realTimeFiltering: boolean }).realTimeFiltering = true
  }
  scene.materials.forEach(filter)
  const added = scene.onNewMaterialAddedObservable.add(filter)

  // The contact shadow: a plane just above the floor, black, its opacity a blurred rounded rectangle.
  let contact: { mesh: Mesh; material: StandardMaterial; texture: DynamicTexture } | null = null
  const dropContact = () => {
    contact?.mesh.dispose()
    contact?.material.dispose()
    contact?.texture.dispose()
    contact = null
  }
  const contactShadow = (footprints: Footprint[], feet: Foot[] = []) => {
    dropContact()
    if (footprints.length === 0 || typeof document === 'undefined') return
    const margin = 0.5
    const minX = Math.min(...footprints.map((f) => f.x - f.width / 2)) - margin
    const maxX = Math.max(...footprints.map((f) => f.x + f.width / 2)) + margin
    const minZ = Math.min(...footprints.map((f) => f.z - f.depth / 2)) - margin
    const maxZ = Math.max(...footprints.map((f) => f.z + f.depth / 2)) + margin
    const width = maxX - minX
    const depth = maxZ - minZ
    const size = 512
    const texture = new DynamicTexture('studio-contact', { width: size, height: size }, scene, true)
    const context = texture.getContext() as unknown as CanvasRenderingContext2D
    if (!context || typeof context.fillRect !== 'function') {
      texture.dispose()
      return
    }
    const sx = size / width
    const sz = size / depth
    context.clearRect(0, 0, size, size)
    // Two layers: a wide faint one, and a tight darker one right under the base. On the ground the canvas's left
    // column lies at -x and its top row at -z (checked against an L-shaped corner sofa).
    for (const [blur, alpha, inset] of [
      [40, 0.45, -0.03],
      [12, 0.6, 0.03],
    ] as const) {
      context.filter = `blur(${blur}px)`
      context.fillStyle = `rgba(0, 0, 0, ${alpha})`
      // One path, filled once, so where two parts meet the shadow isn't twice as dark.
      context.beginPath()
      for (const f of footprints)
        context.rect((f.x - f.width / 2 + inset - minX) * sx, (f.z - f.depth / 2 + inset - minZ) * sz, (f.width - inset * 2) * sx, (f.depth - inset * 2) * sz)
      context.fill()
    }
    // Under each foot, a small dark spot that fades out: where it touches the floor, no light gets in.
    context.filter = 'none'
    for (const foot of feet) {
      const cx = (foot.x - minX) * sx
      const cy = (foot.z - minZ) * sz
      const reach = foot.radius * 2.6 * sx
      const spot = context.createRadialGradient(cx, cy, 0, cx, cy, reach)
      spot.addColorStop(0, 'rgba(0, 0, 0, 0.7)')
      spot.addColorStop(0.4, 'rgba(0, 0, 0, 0.4)')
      spot.addColorStop(1, 'rgba(0, 0, 0, 0)')
      context.fillStyle = spot
      context.fillRect(cx - reach, cy - reach, reach * 2, reach * 2)
    }
    texture.hasAlpha = true
    texture.update(false)
    const material = new StandardMaterial('studio-contact', scene)
    material.diffuseColor = new Color3(0, 0, 0)
    material.specularColor = new Color3(0, 0, 0)
    material.disableLighting = true
    material.opacityTexture = texture
    material.disableDepthWrite = true
    const mesh = CreateGround('studio-contact', { width, height: depth }, scene)
    mesh.position.set((minX + maxX) / 2, 0.002, (minZ + maxZ) / 2)
    mesh.material = material
    mesh.isPickable = false
    contact = { mesh, material, texture }
  }

  const keyDirection = key.direction.clone()
  const keyPosition = key.position.clone()
  const fillDirection = fill.direction.clone()
  const around = (v: Vector3, yaw: number) =>
    new Vector3(v.x * Math.cos(yaw) + v.z * Math.sin(yaw), v.y, v.z * Math.cos(yaw) - v.x * Math.sin(yaw))

  return {
    contactShadow,
    turn: (yaw) => {
      // Turned towards a scene with a wall, the key light is the sun: lower and from the side, so the wall around the
      // product is lit as well as the product, and the product's shadow falls on it sharp, as sunlight's does.
      const room = yaw !== 0
      key.direction = around(room ? new Vector3(0.95, -0.8, -0.75).normalize() : keyDirection, yaw)
      key.intensity = room ? 2.9 : 2.1
      processing.exposure = room ? 1.12 : 1
      // Close exponential shadows: soft-edged like the studio's, but without the light leaking where the shadow falls
      // right behind what casts it (a sash on its frame).
      shadows.useBlurExponentialShadowMap = !room
      shadows.useBlurCloseExponentialShadowMap = room
      shadows.blurKernel = room ? 16 : 48
      shadows.darkness = room ? 0.2 : 0.55
      key.position = around(keyPosition, yaw)
      // The shadow's depth range follows what casts it, wherever the light now stands.
      key.autoCalcShadowZBounds = room
      fill.direction = around(fillDirection, yaw)
      // A wall bounces light back up: the top of an opening is in the shade, not in the dark.
      sky.groundColor = yaw === 0 ? new Color3(0.32, 0.3, 0.28) : new Color3(0.58, 0.57, 0.55)
    },
    castShadows: (meshes) => {
      const map = shadows.getShadowMap()
      if (map) map.renderList = [...meshes]
    },
    dispose: () => {
      dropContact()
      scene.onNewMaterialAddedObservable.remove(added)
      scene.environmentTexture = null
      probe.dispose()
      for (const mesh of backdrop) mesh.dispose()
      domeMaterial.dispose(true, true)
      softboxMaterial.dispose()
      shadows.dispose()
      floor.dispose()
      floorMaterial.dispose()
      key.dispose()
      fill.dispose()
      sky.dispose()
    },
  }
}

export type { Foot, Footprint, Studio }
export { createStudio }
