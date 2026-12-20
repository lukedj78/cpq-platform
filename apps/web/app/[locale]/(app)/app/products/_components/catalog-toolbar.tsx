"use client";

import { Icon } from "@cpq-platform/ui/components/icon";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@cpq-platform/ui/components/input-group";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { SegmentedControl, SegmentedControlItem } from "@cpq-platform/ui/components/segmented-control";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";

export type CatalogFilter = "all" | "draft" | "review";
export type CatalogSort = "recent" | "name";

/** Wireframe D1's toolbar: search by name or code, the three views with their counts, the order. All in the URL. */
export function CatalogToolbar({
  counts,
  filter,
  sort,
  query,
}: {
  counts: Record<CatalogFilter, number>;
  filter: CatalogFilter;
  sort: CatalogSort;
  query: string;
}) {
  const t = useTranslations("Products");
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const go = (key: string, value: string, fallback: string) => {
    const next = new URLSearchParams(search.toString());
    if (value === fallback) next.delete(key);
    else next.set(key, value);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  };
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {/* The phone board says it shorter, in a taller field. */}
      {(["wide", "phone"] as const).map((size) => (
        <InputGroup key={size} className={size === "wide" ? "w-80 max-md:hidden" : "min-h-11 w-full md:hidden"}>
          <InputGroupInput
            type="search"
            aria-label={t("search")}
            placeholder={size === "wide" ? t("search") : t("searchShort")}
            defaultValue={query}
            onChange={(e) => go("q", e.target.value.trim(), "")}
          />
          <InputGroupAddon>
            <Icon name="search" />
          </InputGroupAddon>
        </InputGroup>
      ))}
      <SegmentedControl<CatalogFilter>
        className="max-md:hidden"
        aria-label={t("views")}
        value={filter}
        onValueChange={(value) => go("view", value ?? "all", "all")}
      >
        {(["all", "draft", "review"] as const).map((key) => (
          <SegmentedControlItem key={key} value={key}>
            {t(`view.${key}`, { count: counts[key] })}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      <NativeSelect
        aria-label={t("sortLabel")}
        className="ms-auto w-50 max-md:hidden"
        value={sort}
        onChange={(e) => go("sort", e.target.value, "recent")}
      >
        <NativeSelectOption value="recent">{t("sort.recent")}</NativeSelectOption>
        <NativeSelectOption value="name">{t("sort.name")}</NativeSelectOption>
      </NativeSelect>
    </div>
  );
}
