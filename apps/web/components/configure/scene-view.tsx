"use client";

import { diffScenes, type SceneSpec } from "@cpq-platform/engine";
import { Alert, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Icon } from "@cpq-platform/ui/components/icon";
import {
  useViewer3D,
  Viewer3D,
  Viewer3DControls,
  type Viewer3DSceneContext,
  type Viewer3DView,
  Viewer3DViews,
} from "@cpq-platform/ui/components/viewer-3d";
import { cn } from "@cpq-platform/ui/lib/cn";
import { useTranslations } from "next-intl";
import { type CSSProperties, type ReactNode, type RefObject, useEffect, useMemo, useRef, useState } from "react";
import { preload } from "react-dom";
import type { Realised } from "@/lib/scene/realise";
import { focusOn, framing } from "@/lib/scene/realise";

/** The accent of the parts that changed with the last choice: the design's primary (board G26). */
const ACCENT = "#533AFD";

/** What the viewer holds between renders: the drawn scene, its camera, the newest spec and the one shown. */
type Live = {
  realised: Realised | null;
  camera: Viewer3DSceneContext["camera"] | null;
  spec: SceneSpec;
  shown: SceneSpec | null;
  glide: Viewer3DSceneContext["glide"] | null;
  /** The choices the view was last brought close for, as a key: it moves again only when they change. */
  focused: string;
  /** Whether the camera is close to a piece. */
  near: boolean;
};

/** Draws `spec` in place of what is shown, outlines what changed, and frames the product again whenever its size or its middle moved. */
function show(state: Live, spec: SceneSpec, setChanged: (n: number) => void) {
  if (!state.realised || !state.shown) return;
  // The first parts on an empty stage are not a change: the camera frames them instead.
  const parts = (x: SceneSpec) => x.meshes.filter((m) => m.node !== "backdrop").length;
  const first = parts(state.shown) === 0;
  const before = framing(state.shown);
  const d = diffScenes(state.shown, spec);
  const marked = first ? [] : [...d.added, ...d.changed];
  state.realised.update(spec, marked);
  state.shown = spec;
  setChanged(first ? 0 : marked.length + d.removed.length);
  const after = framing(spec);
  // The middle counts too: a frame that gets its depth keeps its size when it is wider than deep.
  const moved = Math.max(
    Math.abs(after.radius - before.radius),
    ...after.target.map((x, i) => Math.abs(x - (before.target[i] ?? x))),
  );
  if (state.camera && (first || moved > before.radius * 0.02)) aim(state.camera, spec);
}

/** The elevation's lens, in radians: narrow enough that what is drawn has no perspective left to see. */
const LONG_LENS = 0.02;

/** The top of the floor the product stands on, if the scene has one: its widest flat piece of scenery. */
function floor(spec: SceneSpec) {
  const flat = spec.meshes.filter((m) => m.node === "backdrop" && m.size[1] < 0.1 && m.size[0] > 2 && m.size[2] > 2);
  if (flat.length === 0) return undefined;
  const widest = flat.reduce((a, b) => (b.size[0] * b.size[2] > a.size[0] * a.size[2] ? b : a));
  return widest.at[1] + widest.size[1] / 2;
}

/**
 * How much farther the camera stands in a narrow view: the framing fits a view a fifth wider than tall or more; in
 * a squarer or taller one (board G27, beside the choices) the product's width would run past the sides.
 */
function reach(camera: NonNullable<Live["camera"]>) {
  const engine = camera.getEngine();
  return Math.max(1, (1.2 * engine.getRenderHeight()) / Math.max(1, engine.getRenderWidth()));
}

/** Points the camera at the product and sets it as far as the product needs, from the scene's bounds. */
function aim(camera: NonNullable<Live["camera"]>, spec: SceneSpec) {
  const f = framing(spec);
  // In the elevation the camera stands farther away by its long lens (`metadata.lens`): home stays the 3D's own.
  const lens = (camera.metadata?.lens as number | undefined) ?? 1;
  const radius = f.radius * reach(camera);
  // Close enough to see a handle's screw: the view comes that close by itself while the handle is chosen.
  camera.lowerRadiusLimit = radius * 0.08 * lens;
  camera.upperRadiusLimit = radius * 2.5 * lens;
  // Babylon turns the camera to look at a new target from where it stands: the angle it was at is kept instead.
  const { alpha, beta } = camera;
  camera.setTarget(camera.target.clone().set(...f.target));
  camera.alpha = alpha;
  camera.beta = beta;
  camera.radius = radius * lens;
  // Where the viewer's reset comes back to: this framing, not the empty scene it started on.
  camera.metadata = { ...camera.metadata, home: { radius, target: [...f.target] } };
}

/**
 * The newest spec, once the page has shown the choice that made it: drawing the product again takes longer than a
 * click should, so the choice appears first and the product follows.
 */
function useAfterPaint(spec: SceneSpec) {
  const [drawn, setDrawn] = useState(spec);
  useEffect(() => {
    // The frame shows the choice; the task after it draws. Never called off, or a measure being dragged (a new spec
    // every frame) would leave the product still until the hand stops.
    requestAnimationFrame(() => window.setTimeout(() => setDrawn(spec)));
  }, [spec]);
  return drawn;
}

/**
 * Board G26: the product in 3D, as the engine describes it (describeVisual → buildScene). The person
 * turns it, zooms and picks a view; the parts that changed with the last choice are outlined. Where
 * 3D can't run, and while it loads, the 2D drawing stands in (`fallback`).
 */
/** What only the 3D needs (opening the sash): nothing where 3D can't run and the drawing stands in its place. */
function When3D({ children }: { children: ReactNode }) {
  return useViewer3D().status === "unsupported" ? null : children;
}

export function SceneView({
  spec: latest,
  label,
  caption,
  modes,
  notice,
  fallback,
  focus,
  elevation = false,
  publicSite = false,
  snapshotRef,
  className,
}: {
  spec: SceneSpec;
  /** On the customer's site (the widget): nothing that is not there yet, so no «Vedi in AR» to come. */
  publicSite?: boolean;
  /** The elevation (Prospetto): the product straight from the front, without perspective, as on a drawing. */
  elevation?: boolean;
  /**
   * The attributes being chosen (the step's): the view comes close to the pieces the pack ties to them (the handle
   * while the handle is chosen), and back to the whole product when they have none.
   */
  focus?: readonly string[];
  label: string;
  caption?: string;
  /** The switch between 3D and the 2D drawing, over the view's top left (board G26). */
  modes?: ReactNode;
  /** What the drawing doesn't follow yet (a measure past its limit), over its top (board G27); not on a phone. */
  notice?: string;
  fallback?: ReactNode;
  /**
   * Filled while the 3D runs with a function that takes a picture of the product for the quote's PDF (F3.10.7): a
   * PNG data URL, from the first view and framed on the whole product. Null while the 3D is not there.
   */
  snapshotRef?: RefObject<(() => Promise<string>) | null>;
  className?: string;
}) {
  const t = useTranslations("Configure");
  const spec = useAfterPaint(latest);
  const live = useRef<Live>({
    realised: null,
    camera: null,
    spec,
    shown: null,
    glide: null,
    focused: "",
    near: false,
  });
  const [changed, setChanged] = useState(0);
  const [ready, setReady] = useState(false);
  const frame = useMemo(() => framing(spec), [spec]);

  // A new spec from the engine: draw it, and outline what is new or different since the last one.
  useEffect(() => {
    const state = live.current;
    state.spec = spec;
    if (!state.realised || !state.shown) return;
    // Drawn already when the effect runs again for the same spec (React re-runs effects in development):
    // only the moment of the outline is set again, or it would never go away.
    if (state.shown !== spec) show(state, spec, setChanged);
    // The outline says what the last choice changed, for a moment; then the product stands alone again.
    const settle = window.setTimeout(() => {
      state.realised?.update(spec, []);
      setChanged(0);
    }, 4000);
    return () => window.clearTimeout(settle);
  }, [spec]);

  // The step being configured: the camera glides to its pieces, or back to the whole product.
  const focusKey = (focus ?? []).join(",");
  useEffect(() => {
    const state = live.current;
    const camera = state.camera;
    if (!camera || !state.glide) return;
    // The elevation holds the camera straight in front: nothing to come close to there.
    if (elevation) {
      state.focused = focusKey;
      state.near = false;
      return;
    }
    const near = focusOn(spec, focusKey ? focusKey.split(",") : []);
    // Back to the whole product when the choice is another, or when its piece is gone (the threshold switched off).
    const back = !near && (focusKey !== state.focused || state.near);
    state.focused = focusKey;
    state.near = near !== null;
    // Closer than the whole product, never farther: a piece as big as the product (an insect screen) stays framed
    // as the product is, the wall's edge out of sight.
    const home = camera.metadata?.home as { radius: number } | undefined;
    if (near)
      state.glide({ target: near.target, radius: Math.min(near.radius * reach(camera), home?.radius ?? Infinity) });
    else if (back) {
      const home = camera.metadata?.home as { radius: number; target: [number, number, number] } | undefined;
      if (home) state.glide({ target: home.target, radius: home.radius });
    }
  }, [focusKey, spec, elevation]);

  // Opening: the moving pieces turn and slide from closed to open in a second, as the pack describes them. A new way
  // of opening (a tilting sash instead of a swinging one) shows itself once, opening and closing again; any other
  // choice (a profile, a colour, a measure) leaves the sashes as they are, open if the person opened them (Luca,
  // 2026-12-22: the window opened and closed again after every choice). The ways of opening, not how many pieces
  // move: a profile with another glazing bead moves more pieces the same way.
  const [open, setOpen] = useState(false);
  const moves = spec.meshes.some((m) => m.open && (m.open.angle !== 0 || m.open.slide.some((v) => v !== 0)));
  const motion = [
    ...new Set(
      spec.meshes
        .filter((m) => m.open)
        .map((m) => `${m.open?.axis}${Math.sign(m.open?.angle ?? 0)}${m.open?.slide.map(Math.sign).join("")}`),
    ),
  ]
    .sort()
    .join();
  const amount = useRef(0);
  useEffect(() => {
    const to = open ? 1 : 0;
    let frame = 0;
    let last = performance.now();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const step = (now: number) => {
      const delta = now - last;
      last = now;
      amount.current = still
        ? to
        : amount.current + Math.sign(to - amount.current) * Math.min(Math.abs(to - amount.current), delta / 900);
      // Eased: the sash starts and stops gently.
      const t = amount.current;
      live.current.realised?.open(t * t * (3 - 2 * t));
      if (amount.current !== to) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [open]);
  const seen = useRef(motion);
  // Read, not followed: the sashes opening by hand is no new way of opening.
  const isOpen = useRef(open);
  isOpen.current = open;
  useEffect(() => {
    if (seen.current === motion) return;
    seen.current = motion;
    if (!moves || isOpen.current) return;
    setOpen(true);
    const back = window.setTimeout(() => setOpen(false), 2200);
    return () => window.clearTimeout(back);
  }, [motion, moves]);

  const onScene = async ({ scene, studio, camera, glide }: Viewer3DSceneContext) => {
    // x to the right seen from the front, z out of the wall: the engine's axes.
    scene.useRightHandedSystem = true;
    const { realise } = await import("@/lib/scene/realise");
    const state = live.current;
    state.camera = camera;
    state.glide = glide;
    setReady(true);
    state.realised = realise(scene, studio, state.spec, ACCENT);
    state.shown = state.spec;
    // The spec may have moved on while the 3D loaded: the camera frames the one drawn.
    aim(camera, state.spec);
    // The view changes shape (the price's lines open, the menu closes): the product keeps its place in it.
    let was = reach(camera);
    const resized = camera.getEngine().onResizeObservable.add(() => {
      const now = reach(camera);
      camera.upperRadiusLimit = (camera.upperRadiusLimit ?? camera.radius) * (now / was);
      camera.lowerRadiusLimit = (camera.lowerRadiusLimit ?? camera.radius) * (now / was);
      camera.radius *= now / was;
      const home = camera.metadata?.home;
      if (home) camera.metadata = { ...camera.metadata, home: { ...home, radius: home.radius * (now / was) } };
      was = now;
    });
    if (snapshotRef)
      snapshotRef.current = async () => {
        const { snapshot } = await import("@/lib/scene/snapshot");
        return snapshot(camera, state.shown ?? state.spec, { alpha: start.alpha, beta: start.beta });
      };
    return () => {
      if (snapshotRef) snapshotRef.current = null;
      camera.getEngine().onResizeObservable.remove(resized);
      state.realised?.dispose();
      state.realised = null;
      state.camera = null;
      state.glide = null;
      state.shown = null;
      setReady(false);
    };
  };

  // The library's first view (a window from the room, at eye height), or three quarters from above.
  const first = spec.view;
  const start = {
    id: "three-quarter",
    label: t("view3q"),
    alpha: first ? Math.PI / 2 + first.yaw * (Math.PI / 180) : Math.PI / 2 - 0.62,
    beta: first ? Math.PI / 2 - first.pitch * (Math.PI / 180) : 1.12,
  };
  const front = first && Math.abs(first.yaw) > 90 ? -Math.PI / 2 : Math.PI / 2;
  // In a room the camera stays in front of the wall: it turns at most 50 degrees either way, never from behind or
  // beside the wall nor from above it (Luca, 2026-12-22: the side view looked from behind the wall). The side view is
  // then the window seen at an angle, on the side the room's view already leans to, and the top one from up high.
  const facing = start.alpha + Math.atan2(Math.sin(front - start.alpha), Math.cos(front - start.alpha));
  const swing = first ? 50 * (Math.PI / 180) : null;
  const lean = Math.sign(start.alpha - facing) || -1;
  // A view turns the product and keeps the distance: the framing's own, or the one the person zoomed to.
  const views: Viewer3DView[] = [
    start,
    { id: "front", label: t("viewFront"), alpha: front, beta: first ? start.beta : 1.4 },
    { id: "side", label: t("viewSide"), alpha: swing ? facing + lean * 0.6 : 0, beta: first ? start.beta : 1.4 },
    { id: "top", label: t("viewTop"), alpha: front, beta: first ? 1.15 : 0.15 },
  ];

  // The elevation: straight from the front at the product's middle, without perspective, and held there; back to the
  // 3D, the camera turns and zooms again from where it was. Not Babylon's orthographic camera: switching to it makes
  // every material build its shaders again, and for two frames the whole box went pale (Luca, 2026-12-22). A long lens
  // from far away draws the same thing (a 1.2° view from forty times farther) with the shaders the 3D already has.
  useEffect(() => {
    const camera = live.current.camera;
    if (!camera || !ready || !elevation) return;
    const kept = {
      alpha: camera.alpha,
      beta: camera.beta,
      radius: camera.radius,
      target: camera.target.clone(),
      fov: camera.fov,
      minZ: camera.minZ,
      maxZ: camera.maxZ,
      wheel: camera.wheelPrecision,
      limits: [camera.lowerAlphaLimit, camera.upperAlphaLimit, camera.lowerBetaLimit, camera.upperBetaLimit] as const,
    };
    const home = camera.metadata?.home as { radius: number; target: [number, number, number] } | undefined;
    const far = Math.tan(kept.fov / 2) / Math.tan(LONG_LENS / 2);
    const start = kept.target.clone();
    // Held every frame, after anything else that moves the camera: a glide still on its way to an angle the elevation
    // does not allow (a view, the way back home) would tilt it a hair each frame and the limits pull it back, the
    // floor growing and shrinking under the window (Luca, 2026-12-22, on a Mac at 60 frames a second).
    const hold = () => {
      camera.alpha = facing;
      camera.beta = Math.PI / 2;
      // A drawing stops at the floor: seen edge on, nothing below it but what the room puts behind the window.
      // At the product's middle, wherever a new measure moved it.
      const at = (camera.metadata?.home as { target: [number, number, number] } | undefined)?.target ?? [
        start.x,
        start.y,
        start.z,
      ];
      const half = camera.radius * Math.tan(camera.fov / 2);
      const below = floor(live.current.shown ?? live.current.spec);
      const y = below === undefined ? at[1] : Math.max(at[1], below + half);
      if (camera.target.x !== at[0] || camera.target.y !== y || camera.target.z !== at[2])
        camera.target.set(at[0], y, at[2]);
      // Only what stands within a couple of metres of the product: the room in front of it is left out.
      camera.minZ = Math.max(kept.minZ, camera.radius - 2);
      camera.maxZ = camera.radius + 50;
    };
    camera.fov = LONG_LENS;
    camera.metadata = { ...camera.metadata, lens: far };
    camera.lowerAlphaLimit = camera.upperAlphaLimit = facing;
    camera.lowerBetaLimit = camera.upperBetaLimit = Math.PI / 2;
    camera.lowerRadiusLimit = (camera.lowerRadiusLimit ?? kept.radius) * far;
    camera.upperRadiusLimit = (camera.upperRadiusLimit ?? kept.radius) * far;
    camera.wheelPrecision = kept.wheel / far;
    camera.radius = (home?.radius ?? kept.radius) * far;
    hold();
    const each = camera.getScene().onBeforeRenderObservable.add(hold);
    return () => {
      camera.getScene().onBeforeRenderObservable.remove(each);
      camera.fov = kept.fov;
      camera.metadata = { ...camera.metadata, lens: undefined };
      camera.minZ = kept.minZ;
      camera.maxZ = kept.maxZ;
      camera.wheelPrecision = kept.wheel;
      // Back to the 3D as it was, at the zoom the elevation was left at; a measure changed meanwhile set the limits.
      [camera.lowerAlphaLimit, camera.upperAlphaLimit, camera.lowerBetaLimit, camera.upperBetaLimit] = kept.limits;
      camera.lowerRadiusLimit = (camera.lowerRadiusLimit ?? kept.radius) / far;
      camera.upperRadiusLimit = (camera.upperRadiusLimit ?? kept.radius) / far;
      camera.target.copyFrom(kept.target);
      camera.alpha = kept.alpha;
      camera.beta = kept.beta;
      camera.radius = kept.radius;
    };
  }, [elevation, ready, facing]);

  // The colour of what fills the scene behind the product: the wall of a room, the studio's floor otherwise.
  const backdrop = spec.meshes.find((m) => m.node === "backdrop" && !spec.materials[m.material]?.unlit);
  const ground = backdrop ? spec.materials[backdrop.material]?.color : undefined;
  // The images of the scene, fetched with the page rather than once the 3D has loaded.
  for (const m of Object.values(spec.materials))
    if (m.texture) preload(`/scene/textures/${m.texture.name}.jpg`, { as: "image", crossOrigin: "anonymous" });

  return (
    <Viewer3D
      aria-label={label}
      surface="inset"
      className={cn("h-62 shrink-0 md:h-93", className)}
      onScene={onScene}
      // WebGL everywhere for now: the scene is drawn and checked on it (spike F3.10.3, board G26).
      webgpu={false}
      initialView="three-quarter"
      camera={{
        alpha: start.alpha,
        beta: start.beta,
        radius: frame.radius,
        target: frame.target,
        minRadius: frame.radius * 0.3,
        maxRadius: frame.radius * 2.5,
        ...(swing ? { minAlpha: facing - swing, maxAlpha: facing + swing, minBeta: 1.1 } : {}),
      }}
      fallback={fallback}
      // While the 3D loads: the scene's own wall, plain, not the 2D drawing that the 3D then replaces (Luca,
      // 2026-12-22). The drawing stays for where 3D can't run.
      placeholder={
        <div
          className="size-full bg-(--scene-ground,var(--muted))"
          style={{ "--scene-ground": ground } as CSSProperties}
        />
      }
      loadingLabel={t("view3dLoading")}
      unsupportedLabel={t("view3dUnsupported")}
      keyboardHint={t("view3dKeys")}
    >
      {modes ? <div className="absolute start-3 top-3 z-2">{modes}</div> : null}
      <div className="absolute end-3 top-3 z-2 flex gap-1.5">
        {moves ? (
          <When3D>
            <Button variant="secondary" size="sm" aria-pressed={open} onClick={() => setOpen((o) => !o)}>
              <Icon name="door-closed" />
              {open ? t("view3dClose") : t("view3dOpen")}
            </Button>
          </When3D>
        ) : null}
        {publicSite ? null : (
          <Button variant="secondary" size="sm" disabled title={t("soon")} className="max-md:hidden">
            <Icon name="scan-line" />
            {t("viewAr")}
            <Badge variant="solid" size="sm">
              {t("viewArRelease")}
            </Badge>
          </Button>
        )}
        <Viewer3DControls
          aria-label={t("view3dControls")}
          position="top-right"
          className="static"
          show={{ zoom: false, reset: false, rotate: false }}
          labels={{ fullscreen: t("fullscreen"), exitFullscreen: t("exitFullscreen") }}
        />
      </div>
      {spec.meshes.every((m) => m.node === "backdrop") ? (
        <Badge
          variant="surface"
          shape="round"
          className="absolute inset-x-6 top-1/2 z-2 mx-auto w-fit -translate-y-1/2"
        >
          {t("view3dEmpty")}
        </Badge>
      ) : null}
      {notice ? (
        <Alert
          variant="warning"
          appearance="soft-tone"
          size="sm"
          className="absolute inset-x-0 top-16 z-2 mx-auto w-fit max-md:hidden"
        >
          <Icon name="triangle-alert" />
          <AlertTitle>{notice}</AlertTitle>
        </Alert>
      ) : null}
      {/* What changed is for the seller checking a drawing; a customer on the site only sees the product move. */}
      {changed > 0 && !publicSite ? (
        <Badge variant="surface" shape="round" className="absolute start-3 top-14 z-2">
          {t("view3dChanged", { count: changed })}
        </Badge>
      ) : null}
      {caption ? (
        <Badge variant="card" size="code" className="absolute end-3 bottom-13 z-2 max-md:hidden">
          {caption}
        </Badge>
      ) : null}
      {elevation ? null : (
        <Viewer3DViews views={views} aria-label={t("view3dViews")} position="bottom-left" className="max-md:hidden" />
      )}
      <div className="absolute end-3 bottom-3 z-2 flex gap-1.5">
        <Viewer3DControls
          aria-label={t("view3dControls")}
          position="bottom-right"
          orientation="horizontal"
          className="static max-md:hidden"
          show={{ rotate: false, fullscreen: false }}
          labels={{ zoomIn: t("zoomIn"), zoomOut: t("zoomOut"), reset: t("viewReset") }}
        />
        {/* On a phone the fingers zoom: only the way back (board G26, phone). */}
        <Viewer3DControls
          aria-label={t("view3dControls")}
          position="bottom-right"
          className="static md:hidden"
          show={{ zoom: false, rotate: false, fullscreen: false }}
          labels={{ reset: t("viewReset") }}
        />
      </div>
    </Viewer3D>
  );
}
