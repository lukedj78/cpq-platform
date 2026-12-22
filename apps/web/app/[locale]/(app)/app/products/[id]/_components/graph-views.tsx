"use client";

import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@cpq-platform/ui/components/segmented-control";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";

export type GraphView = "map" | "dependencies" | "structure" | "simulate" | "compare";

/** The model as a map (the editor, D3) or as lists (the product's Editor tab): the same switch on both, to go and come back. */
export function MapOrList({ productId, view }: { productId: string; view: "map" | "list" }) {
  const t = useTranslations("Map");
  const router = useRouter();
  const paths = { map: `/app/products/${productId}/editor`, list: `/app/products/${productId}?tab=editor` };
  return (
    <SegmentedControl<"map" | "list">
      aria-label={t("view")}
      value={view}
      onValueChange={(v) => (v === null || v === view ? null : router.push(paths[v]))}
    >
      <SegmentedControlIndicator />
      <SegmentedControlItem value="map">{t("map")}</SegmentedControlItem>
      <SegmentedControlItem value="list">{t("list")}</SegmentedControlItem>
    </SegmentedControl>
  );
}

/** The ways to look at a product's model on the map (boards D38–D42), each its own page. */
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
  const paths: Record<GraphView, string> = {
    map: "editor",
    dependencies: "dependencies",
    structure: "structure",
    simulate: "simulate?view=graph",
    compare: "versions/compare?view=graph&to=draft",
  };
  const views = (Object.keys(paths) as GraphView[]).filter((v) => v !== "compare" || compare);
  return (
    <SegmentedControl<GraphView>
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
