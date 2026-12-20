"use client";

import { useTranslations } from "next-intl";
import { ListToolbar } from "@/components/app/list-toolbar";

export type CatalogSort = "recent" | "name";

/**
 * Wireframe D1's toolbar: search by name or code, all products or one configurator's with their counts, the order.
 * All in the URL.
 */
export function CatalogToolbar({
  total,
  configurators,
  filter,
  sort,
  query,
}: {
  total: number;
  /** Each configurator with how many products it holds. */
  configurators: { id: string; name: string; count: number }[];
  /** "all", or a configurator's id. */
  filter: string;
  sort: CatalogSort;
  query: string;
}) {
  const t = useTranslations("Products");
  return (
    <ListToolbar
      search={{ label: t("search"), short: t("searchShort") }}
      query={query}
      viewsLabel={t("views")}
      views={[
        { value: "all", label: t("view.all", { count: total }) },
        ...configurators.map((c) => ({ value: c.id, label: t("view.configurator", { name: c.name, count: c.count }) })),
      ]}
      view={filter}
      sort={{
        label: t("sortLabel"),
        value: sort,
        options: (["recent", "name"] as const).map((key) => ({ value: key, label: t(`sort.${key}`) })),
      }}
    />
  );
}
