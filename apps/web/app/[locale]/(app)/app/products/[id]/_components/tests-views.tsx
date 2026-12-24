"use client";

import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@cpq-platform/ui/components/segmented-control";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { studioTabHref } from "../versions/_components/version-history";

/** Boards E1 and E6: a product's tests as cases or as the runs made so far; how much they cover comes with R2. */
export function TestsViews({
  productId,
  view,
  className,
}: {
  productId: string;
  view: "cases" | "runs";
  className?: string;
}) {
  const t = useTranslations("TestRuns");
  const router = useRouter();
  return (
    <SegmentedControl
      aria-label={t("views")}
      value={view}
      onValueChange={(next) => {
        if (next && next !== view)
          router.push(next === "runs" ? `/app/products/${productId}/tests/runs` : studioTabHref(productId, "tests"));
      }}
      className={`self-start ${className ?? ""}`}
    >
      <SegmentedControlIndicator />
      <SegmentedControlItem value="cases">{t("cases")}</SegmentedControlItem>
      <SegmentedControlItem value="runs">{t("title")}</SegmentedControlItem>
      <SegmentedControlItem value="coverage" disabled title={t("soon")}>
        {t("coverage")}
      </SegmentedControlItem>
    </SegmentedControl>
  );
}
