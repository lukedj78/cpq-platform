'use client'

// A real-time 3D view on Babylon.js (Apache-2.0): a canvas the person turns with a finger or the mouse, with the
// kit's parts around it. The engine loads after the page mounts, file by file (deep imports, about 370 KB gzipped,
// never the 1.7 MB barrel), so the server sends only the frame, its name and its fallback. WebGPU when the device
// has it, WebGL otherwise; under reduced motion the camera jumps instead of gliding and nothing turns on its own;
// the loop stops while the view is out of sight. You build the scene in `onScene`: the viewer gives you the scene,
// the camera and, unless `studio={false}`, a studio with soft lights, a shadow and reflections.
//
// The canvas is one focusable control (`role="application"`, your `aria-label`): with it focused the arrows turn the
// model, + and − zoom, 0 goes back to the first view, and a double click comes closer to the point under it. Every
// choice the model shows must also be a control on the page. Viewer3DViews and Viewer3DControls are kit Buttons, so a
// person with a keyboard and an agent can turn, zoom and reset it too.
import type { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import type { Observable } from '@babylonjs/core/Misc/observable'
import type { Scene } from '@babylonjs/core/scene'
import { Button } from '@cpq-platform/ui/components/button'
import { ButtonGroup } from '@cpq-platform/ui/components/button-group'
import { Icon } from '@cpq-platform/ui/components/icon'
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from '@cpq-platform/ui/components/segmented-control'
import { Spinner } from '@cpq-platform/ui/components/spinner'
import type { Studio } from '@cpq-platform/ui/components/viewer-3d-studio'
import { cn } from '@cpq-platform/ui/lib/cn'
import { type ComponentProps, type CSSProperties, createContext, type ReactNode, use, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'

type Vec3 = [number, number, number]

/** A named place for the camera: its turn around the model, its height angle and its distance, in radians and metres. */
type Viewer3DView = { id: string; label: string; alpha: number; beta: number; radius?: number }

type Viewer3DCamera = {
  alpha?: number
  beta?: number
  radius?: number
  /** The point the camera turns around. */
  target?: Vec3
  /** How close and how far the person may zoom. */
  minRadius?: number
  maxRadius?: number
  /** How low the camera may go: below the floor by default never. */
  maxBeta?: number
  /** How high it may go: straight above by default. */
  minBeta?: number
  /** How far round it may turn, both ways: all the way by default. A scene with a wall keeps the camera in front of it. */
  minAlpha?: number
  maxAlpha?: number
}

type Viewer3DSceneContext = {
  scene: Scene
  camera: ArcRotateCamera
  engine: AbstractEngine
  /** The studio's lights and shadow, or null with `studio={false}`. */
  studio: Studio | null
  /**
   * Moves the camera smoothly to look at `target` from `radius` (and the angles, if given), as the views do; under
   * reduced motion it jumps. For the app to bring a part into view (the handle while the handle is chosen).
   */
  glide: (to: { alpha?: number; beta?: number; radius?: number; target?: [number, number, number] }) => void
}

type Viewer3DStatus = 'loading' | 'ready' | 'unsupported'

type Viewer3DState = {
  status: Viewer3DStatus
  /** The view the camera is at, until the person turns it by hand. */
  view: string | null
  /** Moves the camera to a view: a glide, or a jump under reduced motion. */
  setView: (view: Viewer3DView) => void
  /** The current frame as a PNG data URL, for a quote or a share card; null before the first frame. */
  snapshot: () => string | null
  /** Where a point of the scene is on the canvas, in pixels from its top left; null when it's behind the camera. */
  project: (at: Vec3) => [number, number] | null
  /** Calls back after every frame; returns the way to stop. */
  onFrame: (callback: () => void) => () => void
  /** Comes closer (1) or steps back (-1), within the camera's limits. */
  zoom: (direction: 1 | -1) => void
  /** Back to the camera the viewer opened with. */
  reset: () => void
  /** Whether the model turns on its own; never under reduced motion. */
  autoRotate: boolean
  setAutoRotate: (on: boolean) => void
  /** Whether the viewer fills the screen, and the way in and out. */
  fullscreen: boolean
  toggleFullscreen: () => void
  /** The scene, once the engine runs: for parts that work on it, as Viewer3DAR does. */
  scene: () => Scene | null
}

const Viewer3DContext = createContext<Viewer3DState | null>(null)

/** The viewer around: its status, the current view and what moves it. Throws outside a Viewer3D. */
function useViewer3D() {
  const state = use(Viewer3DContext)
  if (!state) throw new Error('useViewer3D must be used inside a Viewer3D.')
  return state
}

/** Reduced motion, from the system or from the kit's own preference on an ancestor (`data-motion="reduce"`). */
function prefersStill(element: Element | null) {
  if (typeof window === 'undefined') return true
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches || Boolean(element?.closest('[data-motion="reduce"]'))
}

type Viewer3DProps = Omit<ComponentProps<'div'>, 'children'> & {
  /** Names the 3D view for assistive technology: what it shows ("Three-seat sofa in sage cotton"). */
  'aria-label': string
  /** Builds the scene once the engine is ready. May return a function that undoes it. */
  onScene: (context: Viewer3DSceneContext) => void | (() => void) | Promise<void | (() => void)>
  camera?: Viewer3DCamera
  /** The studio's lights, shadow and reflections. On by default. */
  studio?: boolean
  /** Try WebGPU before WebGL. On by default. */
  webgpu?: boolean
  /** Shown instead of the canvas where 3D can't run, and until the first frame unless there is a `placeholder`. */
  fallback?: ReactNode
  /** Shown until the first frame in place of the fallback: a plain ground like the scene's, not another drawing. */
  placeholder?: ReactNode
  /** Names the spinner while the engine loads. */
  loadingLabel?: string
  /** Said where 3D can't run and no fallback was given. */
  unsupportedLabel?: string
  /** Tells a keyboard user the keys, read with the canvas's name. */
  keyboardHint?: string
  /** Turns the model slowly until the person takes it in hand. Off by default; never under reduced motion. */
  autoRotate?: boolean
  /** The id of the view `camera` starts at, so Viewer3DViews shows it chosen; a reset comes back to it. */
  initialView?: string
  /** `card` (default) sits on the page's surface; `inset`, a hairline and the muted fill, sits in a form (board G26). */
  surface?: 'card' | 'inset'
  children?: ReactNode
}

function Viewer3D({
  'aria-label': label,
  onScene,
  camera: cameraOptions,
  studio = true,
  webgpu = true,
  fallback,
  placeholder,
  loadingLabel = 'Loading the 3D view',
  unsupportedLabel = 'This device can’t show the 3D view.',
  keyboardHint = 'Arrow keys turn the model, plus and minus zoom, 0 resets the view.',
  autoRotate: autoRotateAtStart = false,
  initialView,
  surface = 'card',
  className,
  children,
  ...props
}: Viewer3DProps) {
  const box = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [status, setStatus] = useState<Viewer3DStatus>('loading')
  const [view, setViewId] = useState<string | null>(autoRotateAtStart ? null : (initialView ?? null))
  const startView = useRef(initialView ?? null)
  const [autoRotate, setAutoRotate] = useState(autoRotateAtStart)
  const [fullscreen, setFullscreen] = useState(false)
  const hintId = useId()
  // What the effect below fills once the engine runs; the context reads it through these refs.
  const live = useRef<{
    scene: Scene | null
    camera: ArcRotateCamera | null
    goTo: ((view: Viewer3DView) => void) | null
    zoom: ((direction: 1 | -1) => void) | null
    reset: (() => void) | null
    project: ((at: Vec3) => [number, number] | null) | null
    frames: Set<() => void>
    autoRotate: boolean
  }>({ scene: null, camera: null, goTo: null, zoom: null, reset: null, project: null, frames: new Set(), autoRotate: autoRotateAtStart })
  useEffect(() => {
    live.current.autoRotate = autoRotate
  }, [autoRotate])
  const build = useRef(onScene)
  useEffect(() => {
    build.current = onScene
  })
  const options = useRef({ cameraOptions, studio, webgpu })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    // StrictMode runs this twice in development, and the engine is made asynchronously: whatever finishes after
    // the cleanup ran disposes itself.
    let disposed = false
    let cleanup = () => {}
    const { cameraOptions: start = {}, studio: withStudio, webgpu: tryWebGpu } = options.current

    void (async () => {
      try {
        const [{ Engine }, { WebGPUEngine }, { Scene }, { ArcRotateCamera }, { Vector3, Matrix }] = await Promise.all([
          import('@babylonjs/core/Engines/engine'),
          import('@babylonjs/core/Engines/webgpuEngine'),
          import('@babylonjs/core/scene'),
          import('@babylonjs/core/Cameras/arcRotateCamera'),
          import('@babylonjs/core/Maths/math.vector'),
          // Side effects the scene relies on: the default material and the camera's pointer input.
          import('@babylonjs/core/Materials/standardMaterial'),
          import('@babylonjs/core/Cameras/Inputs/arcRotateCameraPointersInput'),
          // Picking, for the double click that comes closer.
          import('@babylonjs/core/Culling/ray'),
        ])
        if (disposed) return
        let engine: AbstractEngine
        if (tryWebGpu && (await WebGPUEngine.IsSupportedAsync)) {
          const gpu = new WebGPUEngine(canvas, { antialias: true, premultipliedAlpha: true })
          await gpu.initAsync()
          engine = gpu
        } else engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true, premultipliedAlpha: true }, true)
        if (disposed) {
          engine.dispose()
          return
        }
        const scene = new Scene(engine)
        const target = start.target ?? [0, 0.4, 0]
        const camera = new ArcRotateCamera('viewer-camera', start.alpha ?? -Math.PI / 2 - 0.5, start.beta ?? 1.2, start.radius ?? 4, new Vector3(...target), scene)
        camera.lowerRadiusLimit = start.minRadius ?? 1
        camera.upperRadiusLimit = start.maxRadius ?? 12
        camera.upperBetaLimit = start.maxBeta ?? Math.PI / 2 - 0.05
        camera.lowerBetaLimit = start.minBeta ?? 0.15
        if (start.minAlpha !== undefined) camera.lowerAlphaLimit = start.minAlpha
        if (start.maxAlpha !== undefined) camera.upperAlphaLimit = start.maxAlpha
        camera.wheelDeltaPercentage = 0.01
        camera.pinchDeltaPercentage = 0.004
        camera.minZ = 0.05
        // The viewer reads the keys itself, to glide like the buttons do.
        camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput')
        camera.attachControl(canvas, true)

        let studioHandle: Studio | null = null
        if (withStudio) {
          const { createStudio } = await import('./viewer-3d-studio')
          if (disposed) {
            scene.dispose()
            engine.dispose()
            return
          }
          studioHandle = createStudio(scene)
        }
        // Filled in below, once the camera's glide exists: the app's scene may call it from then on.
        const fly: { to: Viewer3DSceneContext['glide'] | null } = { to: null }
        const undo = await build.current({ scene, camera, engine, studio: studioHandle, glide: (to) => fly.to?.(to) })
        if (disposed) {
          if (typeof undo === 'function') undo()
          studioHandle?.dispose()
          scene.dispose()
          engine.dispose()
          return
        }

        // Frames still to draw whatever happens: a change the scene can't see (an image loading, the app waiting for
        // its new pieces to be ready, about thirty frames at most) is drawn through to its end.
        let owed = 2
        const wake = (frames = 2) => {
          owed = Math.max(owed, frames)
        }
        // Pieces, materials, images or lights coming and going: drawn until the app's new pieces are ready.
        const watch = <T,>(changed: Observable<T>) => {
          const each = changed.add(() => wake(40))
          return () => changed.remove(each)
        }
        const scenery = [
          watch(scene.onNewMeshAddedObservable),
          watch(scene.onMeshRemovedObservable),
          watch(scene.onNewMaterialAddedObservable),
          watch(scene.onMaterialRemovedObservable),
          watch(scene.onNewTextureAddedObservable),
          watch(scene.onTextureRemovedObservable),
          watch(scene.onNewTransformNodeAddedObservable),
          watch(scene.onTransformNodeRemovedObservable),
          watch(scene.onNewLightAddedObservable),
          watch(scene.onLightRemovedObservable),
        ]
        const restored = engine.onContextRestoredObservable.add(() => wake())
        const view = () =>
          [camera.alpha, camera.beta, camera.radius, camera.target.x, camera.target.y, camera.target.z, camera.fov, camera.minZ, camera.maxZ, camera.inertialAlphaOffset, camera.inertialBetaOffset, camera.inertialRadiusOffset, camera.inertialPanningX, camera.inertialPanningY].join()
        // Where every piece stands: a matrix's flag changes whenever the matrix does.
        const poses = () => {
          let sum = 0
          for (const node of scene.transformNodes) sum += node.computeWorldMatrix().updateFlag
          for (const mesh of scene.meshes) sum += mesh.computeWorldMatrix().updateFlag
          return sum
        }
        let drawnView = ''
        let drawnPoses = Number.NaN

        // The camera glides to a goal, on the shortest way round; under reduced motion it jumps.
        type Goal = { alpha: number; beta: number; radius: number; target: Vec3 }
        let goal: Goal | null = null
        const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))
        const clampRadius = (radius: number) => Math.min(camera.upperRadiusLimit ?? radius, Math.max(camera.lowerRadiusLimit ?? radius, radius))
        const clampAlpha = (alpha: number) => Math.min(camera.upperAlphaLimit ?? alpha, Math.max(camera.lowerAlphaLimit ?? alpha, alpha))
        const clampBeta = (beta: number) => Math.min(camera.upperBetaLimit ?? beta, Math.max(camera.lowerBetaLimit ?? beta, beta))
        const now = (): Goal => goal ?? { alpha: camera.alpha, beta: camera.beta, radius: camera.radius, target: [camera.target.x, camera.target.y, camera.target.z] }
        const glide = (next: Partial<Goal>) => {
          const from = now()
          const to: Goal = {
            alpha: clampAlpha(next.alpha === undefined ? from.alpha : camera.alpha + wrap(next.alpha - camera.alpha)),
            beta: clampBeta(next.beta ?? from.beta),
            radius: clampRadius(next.radius ?? from.radius),
            target: next.target ?? from.target,
          }
          if (prefersStill(box.current)) {
            // The target first: assigning it works out the angles and radius again from where the camera stands.
            camera.target = new Vector3(...to.target)
            camera.alpha = to.alpha
            camera.beta = to.beta
            camera.radius = to.radius
            goal = null
          } else goal = to
          wake()
        }
        fly.to = glide
        const first: Goal = { alpha: camera.alpha, beta: camera.beta, radius: camera.radius, target: [...target] }
        live.current.goTo = (next) => glide({ alpha: next.alpha, beta: next.beta, radius: next.radius })
        live.current.zoom = (direction) => glide({ radius: now().radius * (direction > 0 ? 0.8 : 1.25) })
        // The app may move the camera once its model is in (a scene that arrives after the first frame): it leaves the
        // new framing in camera.metadata.home ({ radius, target }), and a reset comes back there, at the first angle.
        live.current.reset = () => glide({ ...first, ...(camera.metadata as { home?: Partial<Goal> } | null)?.home })
        let held = false
        scene.onBeforeRenderObservable.add(() => {
          const delta = engine.getDeltaTime()
          if (!goal) {
            // A slow turn, a full circle in about 40 seconds, paused while the person holds the model.
            if (live.current.autoRotate && !held && !prefersStill(box.current)) camera.alpha += (delta / 1000) * 0.16
            return
          }
          // The limits may have closed in since the glide set off (a drawing straight from the front holds the angles):
          // a goal past them would be chased for ever, the camera nudged out each frame and pulled back by its limits.
          goal = { ...goal, alpha: clampAlpha(goal.alpha), beta: clampBeta(goal.beta), radius: clampRadius(goal.radius) }
          const step = 1 - Math.exp(-delta / 120)
          camera.alpha += (goal.alpha - camera.alpha) * step
          camera.beta += (goal.beta - camera.beta) * step
          camera.radius += (goal.radius - camera.radius) * step
          const aim = new Vector3(...goal.target)
          // In place: assigning camera.target would keep the camera where it stands and work out a new radius from
          // there, undoing the glide's own radius.
          camera.target.copyFrom(Vector3.Lerp(camera.target, aim, step))
          if (Math.abs(goal.alpha - camera.alpha) + Math.abs(goal.beta - camera.beta) + Math.abs(goal.radius - camera.radius) + Vector3.Distance(camera.target, aim) < 0.001) goal = null
        })
        const turning = () => live.current.autoRotate && !held && !prefersStill(box.current)
        const tick = () => {
          const before = view()
          if (owed <= 0 && !goal && !turning() && before === drawnView && poses() === drawnPoses && scene.isReady()) return
          owed = Math.max(0, owed - 1)
          scene.render()
          drawnView = view()
          drawnPoses = poses()
          // Moved while drawing (a glide on its way, inertia after a drag, a view the app holds): one more.
          if (drawnView !== before) wake(1)
        }
        // Turned by hand, the camera is at no named view any more.
        const byHand = () => {
          goal = null
          setViewId(null)
          wake()
        }
        const grab = () => {
          held = true
          byHand()
        }
        const letGo = () => {
          held = false
          wake()
        }
        // Keys, with the canvas focused: arrows turn and tilt, + and − zoom, 0 resets.
        const keys = (event: KeyboardEvent) => {
          if (event.altKey || event.ctrlKey || event.metaKey) return
          const turn = event.shiftKey ? 0.4 : 0.15
          const from = now()
          const moves: Record<string, () => void> = {
            ArrowLeft: () => glide({ alpha: from.alpha + turn }),
            ArrowRight: () => glide({ alpha: from.alpha - turn }),
            ArrowUp: () => glide({ beta: from.beta - turn }),
            ArrowDown: () => glide({ beta: from.beta + turn }),
            '+': () => live.current.zoom?.(1),
            '=': () => live.current.zoom?.(1),
            '-': () => live.current.zoom?.(-1),
            _: () => live.current.zoom?.(-1),
            '0': () => live.current.reset?.(),
            Home: () => live.current.reset?.(),
          }
          const move = moves[event.key]
          if (!move) return
          event.preventDefault()
          setViewId(event.key === '0' || event.key === 'Home' ? startView.current : null)
          move()
        }
        // A double click comes closer to the point under the pointer.
        const closer = (event: MouseEvent) => {
          const rect = canvas.getBoundingClientRect()
          const scale = engine.getRenderWidth() / Math.max(1, rect.width)
          const hit = scene.pick((event.clientX - rect.left) * scale, (event.clientY - rect.top) * scale)
          if (!hit?.hit || !hit.pickedPoint) return
          setViewId(null)
          const { x, y, z } = hit.pickedPoint
          glide({ target: [x, y, z], radius: now().radius * 0.6 })
        }
        canvas.addEventListener('pointerdown', grab)
        window.addEventListener('pointerup', letGo)
        canvas.addEventListener('wheel', byHand, { passive: true })
        canvas.addEventListener('keydown', keys)
        canvas.addEventListener('dblclick', closer)

        live.current.project = (at) => {
          const width = engine.getRenderWidth()
          const height = engine.getRenderHeight()
          const point = Vector3.Project(new Vector3(...at), Matrix.Identity(), scene.getTransformMatrix(), camera.viewport.toGlobal(width, height))
          if (point.z < 0 || point.z > 1) return null
          // The render size is in device pixels; the canvas box in CSS pixels.
          const scale = canvas.clientWidth / width
          return [point.x * scale, point.y * scale]
        }
        scene.onAfterRenderObservable.add(() => live.current.frames.forEach((callback) => callback()))
        live.current.scene = scene
        live.current.camera = camera

        // Draw only while the view is on screen, and only when something may have changed: the camera moving (a glide,
        // a hand, its inertia, the app setting it), a piece moving (a sash opening), pieces, materials or images coming
        // and going, a new size. A scene standing still draws nothing: on a computer drawing without a graphics card a
        // frame can take most of a second, and drawing the same frame again and again left the page answering no click.
        let running = false
        const run = (on: boolean) => {
          if (on === running) return
          running = on
          if (on) {
            wake()
            engine.runRenderLoop(tick)
          } else engine.stopRenderLoop()
        }
        const seen = new IntersectionObserver(([entry]) => run(Boolean(entry?.isIntersecting)))
        seen.observe(canvas)
        const sized = new ResizeObserver(() => {
          engine.resize()
          wake()
        })
        sized.observe(canvas)
        scene.executeWhenReady(() => {
          if (disposed) return
          scene.render()
          setStatus('ready')
        })

        cleanup = () => {
          for (const stop of scenery) stop()
          engine.onContextRestoredObservable.remove(restored)
          seen.disconnect()
          sized.disconnect()
          canvas.removeEventListener('pointerdown', grab)
          window.removeEventListener('pointerup', letGo)
          canvas.removeEventListener('wheel', byHand)
          canvas.removeEventListener('keydown', keys)
          canvas.removeEventListener('dblclick', closer)
          engine.stopRenderLoop()
          if (typeof undo === 'function') undo()
          studioHandle?.dispose()
          scene.dispose()
          engine.dispose()
          live.current = { ...live.current, scene: null, camera: null, goTo: null, zoom: null, reset: null, project: null }
        }
      } catch (error) {
        // No WebGL or WebGPU here (an old device, a locked-down browser): the fallback stays.
        if (!disposed) {
          console.warn('Viewer3D: 3D is not available here.', error)
          setStatus('unsupported')
        }
      }
    })()

    return () => {
      disposed = true
      cleanup()
    }
  }, [])

  useEffect(() => {
    const changed = () => setFullscreen(document.fullscreenElement === box.current)
    document.addEventListener('fullscreenchange', changed)
    return () => document.removeEventListener('fullscreenchange', changed)
  }, [])

  const state = useMemo<Viewer3DState>(
    () => ({
      status,
      view,
      setView: (next) => {
        setViewId(next.id)
        live.current.goTo?.(next)
      },
      snapshot: () => {
        const { scene } = live.current
        const canvas = canvasRef.current
        if (!scene || !canvas || status !== 'ready') return null
        scene.render()
        return canvas.toDataURL('image/png')
      },
      project: (at) => live.current.project?.(at) ?? null,
      onFrame: (callback) => {
        live.current.frames.add(callback)
        return () => live.current.frames.delete(callback)
      },
      zoom: (direction) => {
        setViewId(null)
        live.current.zoom?.(direction)
      },
      reset: () => {
        setViewId(startView.current)
        live.current.reset?.()
      },
      autoRotate,
      setAutoRotate,
      fullscreen,
      toggleFullscreen: () => {
        const node = box.current
        if (!node) return
        if (document.fullscreenElement) void document.exitFullscreen()
        else void node.requestFullscreen?.()
      },
      scene: () => live.current.scene,
    }),
    [status, view, autoRotate, fullscreen],
  )

  return (
    <div
      ref={box}
      data-slot="viewer-3d"
      data-status={status}
      aria-busy={status === 'loading' || undefined}
      data-surface={surface}
      className={cn('c-viewer-3d relative isolate min-h-60 overflow-hidden rounded-surface bg-card data-[surface=inset]:border data-[surface=inset]:border-border data-[surface=inset]:bg-muted fullscreen:rounded-none', className)}
      {...props}
    >
      <canvas
        ref={canvasRef}
        role="application"
        aria-roledescription="3D view"
        aria-label={label}
        aria-describedby={hintId}
        tabIndex={status === 'ready' ? 0 : -1}
        data-agent-hidden
        // The camera owns touch gestures on the canvas; the page scrolls everywhere else.
        // The first frame fades in over the ground that waited for it.
        className="absolute inset-0 size-full touch-none rounded-[inherit] outline-none transition-opacity duration-[calc(300ms*var(--motion-speed))] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid focus-visible:outline-(--ring) data-[hidden]:invisible data-[loading]:opacity-0 motion-reduce:transition-none"
        data-hidden={status === 'unsupported' ? '' : undefined}
        data-loading={status === 'loading' ? '' : undefined}
      />
      <span id={hintId} hidden>
        {keyboardHint}
      </span>
      {status !== 'ready' && (
        <div data-slot="viewer-3d-fallback" className="absolute inset-0 z-1 grid place-items-center bg-card text-center text-muted-foreground">
          {status === 'loading' && placeholder !== undefined
            ? placeholder
            : (fallback ?? (status === 'unsupported' ? <p className="max-w-[28ch] p-(--space-16)">{unsupportedLabel}</p> : null))}
          {status === 'loading' && (
            <span className="absolute inset-0 grid place-items-center">
              <Spinner size="text" aria-label={loadingLabel} />
            </span>
          )}
        </div>
      )}
      <Viewer3DContext value={state}>{children}</Viewer3DContext>
    </div>
  )
}

type Viewer3DViewsProps = Omit<ComponentProps<'div'>, 'children' | 'defaultValue' | 'onChange'> & {
  views: Viewer3DView[]
  /** Names the group of views ("Views of the sofa"). */
  'aria-label': string
  /** Where the buttons sit over the view. */
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
}

/**
 * A segmented control that turns the camera to named views (Front, Side, Above). The view the camera is at is the
 * chosen one; turned by hand, the camera is at none of them and nothing is chosen.
 */
function Viewer3DViews({ views, position = 'bottom-left', className, ...props }: Viewer3DViewsProps) {
  const { view, setView, status } = useViewer3D()
  // Where 3D can't run the fallback (a drawing) fills the view: no camera to turn, nothing over its caption.
  if (status === 'unsupported') return null
  return (
    <SegmentedControl
      data-slot="viewer-3d-views"
      data-position={position}
      size="sm"
      value={view}
      disabled={status !== 'ready'}
      onValueChange={(next) => {
        const entry = views.find((candidate) => candidate.id === next)
        if (entry) setView(entry)
      }}
      className={cn(
        'absolute z-2 bg-card',
        'data-[position=top-left]:start-3 data-[position=top-left]:top-3 data-[position=top-right]:end-3 data-[position=top-right]:top-3',
        'data-[position=bottom-left]:start-3 data-[position=bottom-left]:bottom-3 data-[position=bottom-right]:end-3 data-[position=bottom-right]:bottom-3',
        className,
      )}
      {...props}
    >
      <SegmentedControlIndicator />
      {views.map((entry) => (
        <SegmentedControlItem key={entry.id} value={entry.id}>
          {entry.label}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  )
}

type Viewer3DControlsLabels = {
  zoomIn: string
  zoomOut: string
  reset: string
  rotate: string
  fullscreen: string
  exitFullscreen: string
}

type Viewer3DControlsProps = Omit<ComponentProps<'div'>, 'children'> & {
  /** Names the group ("Camera controls"). */
  'aria-label': string
  /** The buttons' names, in the page's language. */
  labels?: Partial<Viewer3DControlsLabels>
  /** Leave out the buttons a page doesn't want. */
  show?: Partial<Record<'zoom' | 'reset' | 'rotate' | 'fullscreen', boolean>>
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
  orientation?: 'horizontal' | 'vertical'
}

const noSubscription = () => () => {}
const fullscreenWorks = () => Boolean(document.fullscreenEnabled)
const never = () => false

const controlLabels: Viewer3DControlsLabels = {
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  reset: 'Reset the view',
  rotate: 'Turn on its own',
  fullscreen: 'Full screen',
  exitFullscreen: 'Exit full screen',
}

/** Zoom in and out, reset the view, turn on its own and full screen, as icon buttons over the view. */
function Viewer3DControls({ labels: given, show = {}, position = 'bottom-right', orientation = 'vertical', className, ...props }: Viewer3DControlsProps) {
  const { status, zoom, reset, autoRotate, setAutoRotate, fullscreen, toggleFullscreen } = useViewer3D()
  const labels = { ...controlLabels, ...given }
  const off = status !== 'ready'
  const { zoom: withZoom = true, reset: withReset = true, rotate: withRotate = true, fullscreen: withFullscreen = true } = show
  // Known only in the browser: the server renders without the button, the page adds it where full screen works.
  const canFill = useSyncExternalStore(noSubscription, fullscreenWorks, never)
  if (status === 'unsupported') return null
  return (
    <ButtonGroup
      data-slot="viewer-3d-controls"
      data-position={position}
      orientation={orientation}
      className={cn(
        // Each button its own ground, round as it is: a ground on the group showed square corners behind them.
        'absolute z-2 [&>*:not(:hover)]:bg-card',
        'data-[position=top-left]:start-3 data-[position=top-left]:top-3 data-[position=top-right]:end-3 data-[position=top-right]:top-3',
        'data-[position=bottom-left]:start-3 data-[position=bottom-left]:bottom-3 data-[position=bottom-right]:end-3 data-[position=bottom-right]:bottom-3',
        className,
      )}
      {...props}
    >
      {withZoom && (
        <>
          <Button variant="outline" size="icon-sm" aria-label={labels.zoomIn} aria-keyshortcuts="+" disabled={off} onClick={() => zoom(1)}>
            <Icon name="plus" />
          </Button>
          <Button variant="outline" size="icon-sm" aria-label={labels.zoomOut} aria-keyshortcuts="-" disabled={off} onClick={() => zoom(-1)}>
            <Icon name="minus" />
          </Button>
        </>
      )}
      {withReset && (
        <Button variant="outline" size="icon-sm" aria-label={labels.reset} aria-keyshortcuts="0" disabled={off} onClick={reset}>
          <Icon name="refresh-ccw" />
        </Button>
      )}
      {withRotate && (
        <Button variant="outline" size="icon-sm" aria-label={labels.rotate} aria-pressed={autoRotate} disabled={off} onClick={() => setAutoRotate(!autoRotate)}>
          <Icon name="rotate-cw" />
        </Button>
      )}
      {withFullscreen && canFill && (
        <Button variant="outline" size="icon-sm" aria-label={fullscreen ? labels.exitFullscreen : labels.fullscreen} disabled={off} onClick={toggleFullscreen}>
          <Icon name={fullscreen ? 'minimize' : 'maximize'} />
        </Button>
      )}
    </ButtonGroup>
  )
}

type Viewer3DHotspotProps = Omit<ComponentProps<'div'>, 'children'> & {
  /** The point of the scene it is pinned to, in metres. */
  at: Vec3
  children: ReactNode
}

/** A label of the page pinned to a point of the model ("Seat height 44 cm"); it follows the camera every frame. */
function Viewer3DHotspot({ at, className, style, children, ...props }: Viewer3DHotspotProps) {
  const { status, project, onFrame } = useViewer3D()
  const ref = useRef<HTMLDivElement>(null)
  const [x, y, z] = at
  useEffect(() => {
    if (status !== 'ready') return
    const place = () => {
      const node = ref.current
      if (!node) return
      const point = project([x, y, z])
      node.hidden = !point
      if (point) node.style.translate = `${point[0]}px ${point[1]}px`
    }
    place()
    return onFrame(place)
  }, [status, project, onFrame, x, y, z])
  if (status !== 'ready') return null
  return (
    <div ref={ref} data-slot="viewer-3d-hotspot" className={cn('pointer-events-none absolute left-0 top-0 z-1', className)} style={style as CSSProperties}>
      <div className="-translate-x-1/2 -translate-y-1/2" {...props}>
        {children}
      </div>
    </div>
  )
}

export type { Viewer3DCamera, Viewer3DControlsLabels, Viewer3DControlsProps, Viewer3DProps, Viewer3DSceneContext, Viewer3DStatus, Viewer3DView }
export { useViewer3D, Viewer3D, Viewer3DControls, Viewer3DHotspot, Viewer3DViews }
