"use client";

import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@cpq-platform/ui/components/segmented-control";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";

export type GraphView = "map" | "dependencies" | "simulate" | "compare";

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
