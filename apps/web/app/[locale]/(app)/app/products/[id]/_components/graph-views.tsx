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

/** The same thing on the map or in words, under one bar: the editor's elements, a simulation's steps, a comparison. */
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

/** The ways to look at a product's model on the map (boards D3, D37–D42), each its own page. */
export function GraphViews({
  productId,
  view,
  compare,
}: {
  productId: string;
  view: GraphView;
  /** Whether there is a published version to compare the draft with. */
  compare: boolean;
}) {
  const t = useTranslations("GraphViews");
  const router = useRouter();
  const phone = useIsMobile();
  const paths: Record<GraphView, string> = {
    map: "editor",
    // No Rule has this id: the page opens the first one.
    rules: "rules/first-rule",
    dependencies: "dependencies",
    structure: "structure",
    simulate: "simulate?view=graph",
    compare: "versions/compare?view=graph&to=draft",
  };
  const views = (Object.keys(paths) as GraphView[]).filter((v) => v !== "compare" || compare);
  return (
    <SegmentedControl<GraphView>
      // All of them on a phone's width.
      size={phone ? "snug" : "default"}
      aria-label={t("label")}
      value={view}
      onValueChange={(v) => (v === null || v === view ? null : router.push(`/app/products/${productId}/${paths[v]}`))}
    >
      <SegmentedControlIndicator />
      {views.map((v) => (
        <SegmentedControlItem key={v} value={v}>
          {t(v)}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}
