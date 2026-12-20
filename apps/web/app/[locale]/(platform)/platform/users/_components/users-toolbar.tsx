"use client";

import type { PlatformUserFilter } from "@cpq-platform/services";
import { Icon } from "@cpq-platform/ui/components/icon";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@cpq-platform/ui/components/input-group";
import { SegmentedControl, SegmentedControlItem } from "@cpq-platform/ui/components/segmented-control";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@cpq-platform/ui/components/select";
import { ToggleGroup, ToggleGroupItem } from "@cpq-platform/ui/components/toggle-group";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";

/** Wireframe P16's toolbar: search by name or email, the three views with their counts, the tenant. All in the URL. */
export function UsersToolbar({
  counts,
  filter,
  query,
  tenant,
  tenants,
}: {
  counts: Record<PlatformUserFilter, number>;
  filter: PlatformUserFilter;
  query: string;
  tenant: string;
  tenants: { id: string; name: string }[];
}) {
  const t = useTranslations("PlatformUsers");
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
    <div className="flex flex-wrap items-center gap-2.5 max-md:gap-3.5">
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
      {/* The phone board draws the views as tabs of their own. */}
      <ToggleGroup<PlatformUserFilter>
        className="md:hidden"
        variant="filter"
        spacing={1.5}
        aria-label={t("views")}
        value={[filter]}
        onValueChange={(value) => value[0] && go("view", value[0], "all")}
      >
        {(["all", "operators", "banned"] as const).map((key) => (
          <ToggleGroupItem key={key} value={key}>
            {t(`view.${key}`, { count: counts[key] })}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <SegmentedControl<PlatformUserFilter>
        className="max-md:hidden"
        aria-label={t("views")}
        value={filter}
        onValueChange={(value) => go("view", value ?? "all", "all")}
      >
        {(["all", "operators", "banned"] as const).map((key) => (
          <SegmentedControlItem key={key} value={key}>
            {t(`view.${key}`, { count: counts[key] })}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      {/* The kit's select: the tenant opens as a menu like every other one, not the system's list. */}
      <Select
        items={[{ value: "", label: t("allTenants") }, ...tenants.map((o) => ({ value: o.id, label: o.name }))]}
        value={tenant}
        onValueChange={(value) => go("tenant", value ?? "", "")}
      >
        <SelectTrigger aria-label={t("tenantFilter")} className="w-50 min-w-0 max-md:hidden">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="">{t("allTenants")}</SelectItem>
          {tenants.map((o) => (
            <SelectItem key={o.id} value={o.id}>
              {o.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
