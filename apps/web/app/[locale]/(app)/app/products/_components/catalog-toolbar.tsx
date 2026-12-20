"use client";

import { useTranslations } from "next-intl";
import { ListToolbar } from "@/components/app/list-toolbar";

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
  return (
    <ListToolbar
      search={{ label: t("search"), short: t("searchShort") }}
      query={query}
      viewsLabel={t("views")}
      views={(["all", "draft", "review"] as const).map((key) => ({
        value: key,
        label: t(`view.${key}`, { count: counts[key] }),
      }))}
      view={filter}
      sort={{
        label: t("sortLabel"),
        value: sort,
        options: (["recent", "name"] as const).map((key) => ({ value: key, label: t(`sort.${key}`) })),
      }}
    />
  );
}
