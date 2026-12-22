"use client";

import { diffScenes, type SceneSpec } from "@cpq-platform/engine";
import { Alert, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Icon } from "@cpq-platform/ui/components/icon";
import {
  Viewer3D,
  Viewer3DControls,
  type Viewer3DSceneContext,
  type Viewer3DView,
  Viewer3DViews,
} from "@cpq-platform/ui/components/viewer-3d";
import { cn } from "@cpq-platform/ui/lib/cn";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import type { Realised } from "@/lib/scene/realise";
import { framing } from "@/lib/scene/realise";

/** The accent of the parts that changed with the last choice: the design's primary (board G26). */
const ACCENT = "#533AFD";

/** What the viewer holds between renders: the drawn scene, its camera, the newest spec and the one shown. */
type Live = {
  realised: Realised | null;
  camera: Viewer3DSceneContext["camera"] | null;
  spec: SceneSpec;
  shown: SceneSpec | null;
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
  const radius = f.radius * reach(camera);
  camera.lowerRadiusLimit = radius * 0.3;
  camera.upperRadiusLimit = radius * 2.5;
  // Babylon turns the camera to look at a new target from where it stands: the angle it was at is kept instead.
  const { alpha, beta } = camera;
  camera.setTarget(camera.target.clone().set(...f.target));
  camera.alpha = alpha;
  camera.beta = beta;
  camera.radius = radius;
  // Where the viewer's reset comes back to: this framing, not the empty scene it started on.
  camera.metadata = { ...camera.metadata, home: { radius, target: [...f.target] } };
}

/**
 * Board G26: the product in 3D, as the engine describes it (describeVisual → buildScene). The person
 * turns it, zooms and picks a view; the parts that changed with the last choice are outlined. Where
 * 3D can't run, and while it loads, the 2D drawing stands in (`fallback`).
 */
export function SceneView({
  spec,
  label,
  caption,
  modes,
  notice,
  fallback,
  className,
}: {
  spec: SceneSpec;
  label: string;
  caption?: string;
  /** The switch between 3D and the 2D drawing, over the view's top left (board G26). */
  modes?: ReactNode;
  /** What the drawing doesn't follow yet (a measure past its limit), over its top (board G27); not on a phone. */
  notice?: string;
  fallback?: ReactNode;
  className?: string;
}) {
  const t = useTranslations("Configure");
  const live = useRef<Live>({
    realised: null,
    camera: null,
    spec,
    shown: null,
  });
  const [changed, setChanged] = useState(0);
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

  const onScene = async ({ scene, studio, camera }: Viewer3DSceneContext) => {
    // x to the right seen from the front, z out of the wall: the engine's axes.
    scene.useRightHandedSystem = true;
    const { realise } = await import("@/lib/scene/realise");
    const state = live.current;
    state.camera = camera;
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
    return () => {
      camera.getEngine().onResizeObservable.remove(resized);
      state.realised?.dispose();
      state.realised = null;
      state.camera = null;
      state.shown = null;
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
  // A view turns the product and keeps the distance: the framing's own, or the one the person zoomed to.
  const views: Viewer3DView[] = [
    start,
    { id: "front", label: t("viewFront"), alpha: front, beta: 1.4 },
    { id: "side", label: t("viewSide"), alpha: 0, beta: 1.4 },
    { id: "top", label: t("viewTop"), alpha: front, beta: 0.15 },
  ];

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
      }}
      fallback={fallback}
      loadingLabel={t("view3dLoading")}
      unsupportedLabel={t("view3dUnsupported")}
      keyboardHint={t("view3dKeys")}
    >
      {modes ? <div className="absolute start-3 top-3 z-2">{modes}</div> : null}
      <div className="absolute end-3 top-3 z-2 flex gap-1.5">
        <Button variant="secondary" size="sm" disabled title={t("soon")} className="max-md:hidden">
          <Icon name="scan-line" />
          {t("viewAr")}
          <Badge variant="solid" size="sm">
            {t("viewArRelease")}
          </Badge>
        </Button>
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
      {changed > 0 ? (
        <Badge variant="surface" shape="round" className="absolute start-3 top-14 z-2">
          {t("view3dChanged", { count: changed })}
        </Badge>
      ) : null}
      {caption ? (
        <Badge variant="card" size="code" className="absolute end-3 bottom-13 z-2 max-md:hidden">
          {caption}
        </Badge>
      ) : null}
      <Viewer3DViews views={views} aria-label={t("view3dViews")} position="bottom-left" className="max-md:hidden" />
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
