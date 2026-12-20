"use client";

import { diffScenes, type SceneSpec } from "@cpq-platform/engine";
import { Badge } from "@cpq-platform/ui/components/badge";
import {
  Viewer3D,
  Viewer3DControls,
  type Viewer3DSceneContext,
  type Viewer3DView,
  Viewer3DViews,
} from "@cpq-platform/ui/components/viewer-3d";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import type { Realised } from "@/lib/scene/realise";
import { framing } from "@/lib/scene/realise";

/** The accent of the parts that changed with the last choice: the design's primary (board G26). */
const ACCENT = "#533AFD";

/**
 * Board G26: the product in 3D, as the engine describes it (describeVisual → buildScene). The person
 * turns it, zooms and picks a view; the parts that changed with the last choice are outlined. Where
 * 3D can't run, and while it loads, the 2D drawing stands in (`fallback`).
 */
export function SceneView({
  spec,
  label,
  caption,
  fallback,
  className,
}: {
  spec: SceneSpec;
  label: string;
  caption?: string;
  fallback?: ReactNode;
  className?: string;
}) {
  const t = useTranslations("Configure");
  const live = useRef<{
    realised: Realised | null;
    camera: Viewer3DSceneContext["camera"] | null;
    spec: SceneSpec;
    shown: SceneSpec | null;
  }>({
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
    if (!state.realised || !state.shown || state.shown === spec) return;
    // The first parts on an empty stage are not a change: the camera frames them instead.
    const parts = (x: SceneSpec) => x.meshes.filter((m) => m.node !== "backdrop").length;
    const first = parts(state.shown) === 0;
    const before = framing(state.shown).radius;
    const d = diffScenes(state.shown, spec);
    const marked = first ? [] : [...d.added, ...d.changed];
    state.realised.update(spec, marked);
    state.shown = spec;
    setChanged(first ? 0 : marked.length + d.removed.length);
    const camera = state.camera;
    if (camera) {
      const f = framing(spec);
      camera.lowerRadiusLimit = f.radius * 0.3;
      camera.upperRadiusLimit = f.radius * 2.5;
      if (first || Math.abs(f.radius - before) > before * 0.25) {
        camera.setTarget(camera.target.clone().set(...f.target));
        camera.radius = f.radius;
      }
    }
  }, [spec]);

  const onScene = async ({ scene, studio, camera }: Viewer3DSceneContext) => {
    // x to the right seen from the front, z out of the wall: the engine's axes.
    scene.useRightHandedSystem = true;
    const { realise } = await import("@/lib/scene/realise");
    const state = live.current;
    state.camera = camera;
    state.realised = realise(scene, studio, state.spec, ACCENT);
    state.shown = state.spec;
    return () => {
      state.realised?.dispose();
      state.realised = null;
      state.camera = null;
      state.shown = null;
    };
  };

  const start = {
    id: "three-quarter",
    label: t("view3q"),
    alpha: Math.PI / 2 - 0.62,
    beta: 1.12,
    radius: frame.radius,
  };
  const views: Viewer3DView[] = [
    start,
    { id: "front", label: t("viewFront"), alpha: Math.PI / 2, beta: 1.4, radius: frame.radius },
    { id: "side", label: t("viewSide"), alpha: 0, beta: 1.4, radius: frame.radius },
    { id: "top", label: t("viewTop"), alpha: Math.PI / 2, beta: 0.15, radius: frame.radius },
  ];

  return (
    <Viewer3D
      aria-label={label}
      className={className}
      onScene={onScene}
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
      {changed > 0 ? (
        <Badge variant="surface" shape="round" className="absolute start-3 top-3 z-2">
          {t("view3dChanged", { count: changed })}
        </Badge>
      ) : null}
      {caption ? (
        <Badge variant="surface" shape="round" className="absolute end-3 top-3 z-2">
          {caption}
        </Badge>
      ) : null}
      <Viewer3DViews views={views} aria-label={t("view3dViews")} position="bottom-left" />
      <Viewer3DControls
        aria-label={t("view3dControls")}
        orientation="horizontal"
        show={{ rotate: false }}
        labels={{
          zoomIn: t("zoomIn"),
          zoomOut: t("zoomOut"),
          reset: t("viewReset"),
          fullscreen: t("fullscreen"),
          exitFullscreen: t("exitFullscreen"),
        }}
      />
    </Viewer3D>
  );
}
