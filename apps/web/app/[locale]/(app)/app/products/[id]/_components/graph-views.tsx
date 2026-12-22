"use client";

import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@cpq-platform/ui/components/segmented-control";
import { useIsMobile } from "@cpq-platform/ui/hooks/use-mobile";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";

export type GraphView = "map" | "rules" | "dependencies" | "structure" | "simulate" | "compare";

export type Shape = "map" | "list";

/** The same thing on the map or in words, under one bar: a simulation's steps, a comparison. */
export function MapOrList({
  view,
  onChange,
  list,
}: {
  view: Shape;
  onChange: (view: Shape) => void;
  /** What the words are called, when they are not a list. */
  list?: string;
}) {
  const t = useTranslations("Map");
  return (
    <SegmentedControl<Shape>
      aria-label={t("view")}
      value={view}
      onValueChange={(v) => (v === null || v === view ? null : onChange(v))}
    >
      <SegmentedControlIndicator />
      <SegmentedControlItem value="map">{t("map")}</SegmentedControlItem>
      <SegmentedControlItem value="list">{list ?? t("list")}</SegmentedControlItem>
    </SegmentedControl>
  );
}

/** The four moments of the work on a model, in their order (Luca, 2026-12-22). */
const STAGES = ["build", "try", "check", "publish"] as const;
type Stage = (typeof STAGES)[number];
const stageOf: Record<GraphView, Stage> = {
  map: "build",
  rules: "build",
  structure: "build",
  simulate: "try",
  dependencies: "check",
  compare: "publish",
};

/** Where the work on a product's model is: build it, try it, check it, publish it. Each opens its own page. */
export function GraphViews({ productId, view }: { productId: string; view: GraphView }) {
  const t = useTranslations("GraphViews");
  const router = useRouter();
  const paths: Record<Stage, string> = {
    build: "editor",
    try: "simulate?view=graph",
    check: "dependencies",
    publish: "versions/compare?view=graph&to=draft",
  };
  const stage = stageOf[view];
  return (
    <SegmentedControl<Stage>
      // All of them on a phone's width.
      size="snug"
      aria-label={t("label")}
      value={stage}
      onValueChange={(v) => (v === null || v === stage ? null : router.push(`/app/products/${productId}/${paths[v]}`))}
    >
      <SegmentedControlIndicator />
      {STAGES.map((v) => (
        <SegmentedControlItem key={v} value={v}>
          {t(v)}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}

export type Building = Shape | "rules" | "structure";
/** Whether a view is one of those the model is built in. */
export const builds = (view: GraphView) => stageOf[view] === "build";

/** The ways to build a model: its elements on the map or in a list, one Rule at a time, the modules from afar. */
export function BuildViews({
  productId,
  view,
  onShape,
}: {
  productId: string;
  view: Building;
  /** Between map and list without leaving the page, where the page has both. */
  onShape?: (shape: Shape) => void;
}) {
  const t = useTranslations("GraphViews");
  const router = useRouter();
  const phone = useIsMobile();
  const paths: Record<Building, string> = {
    map: "editor",
    list: "editor?view=list",
    // No Rule has this id: the page opens the first one.
    rules: "rules/first-rule",
    structure: "structure",
  };
  // On a phone the elements are always a list.
  const ways: Building[] = phone ? ["list", "rules", "structure"] : ["map", "list", "rules", "structure"];
  const now = phone && view === "map" ? "list" : view;
  return (
    <SegmentedControl<Building>
      size="snug"
      aria-label={t("ways")}
      value={now}
      onValueChange={(v) => {
        if (v === null || v === now) return;
        if (onShape && (v === "map" || v === "list")) onShape(v);
        else router.push(`/app/products/${productId}/${paths[v]}`);
      }}
    >
      <SegmentedControlIndicator />
      {ways.map((v) => (
        <SegmentedControlItem key={v} value={v}>
          {t(v)}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}
