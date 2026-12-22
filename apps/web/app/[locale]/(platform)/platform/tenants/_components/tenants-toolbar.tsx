"use client";

import type { TenantFilter } from "@cpq-platform/services";
import { Icon } from "@cpq-platform/ui/components/icon";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@cpq-platform/ui/components/input-group";
import { SegmentedControl, SegmentedControlItem } from "@cpq-platform/ui/components/segmented-control";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";

/** Board P1's toolbar: search by name or address, and the three views with their counts. Both in the URL. */
export function TenantsToolbar({
  counts,
  filter,
  query,
}: {
  counts: Record<TenantFilter, number>;
  filter: TenantFilter;
  query: string;
}) {
  const t = useTranslations("PlatformTenants");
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
    <div className="flex flex-wrap items-center gap-2.5 max-md:hidden">
      <InputGroup className="w-80">
        <InputGroupInput
          type="search"
          aria-label={t("search")}
          placeholder={t("search")}
          defaultValue={query}
          onChange={(e) => go("q", e.target.value.trim(), "")}
        />
        <InputGroupAddon>
          <Icon name="search" />
        </InputGroupAddon>
      </InputGroup>
      <SegmentedControl<TenantFilter>
        aria-label={t("views")}
        value={filter}
        onValueChange={(value) => go("view", value ?? "all", "all")}
      >
        {(["all", "trial", "suspended"] as const).map((key) => (
          <SegmentedControlItem key={key} value={key}>
            {t(`view.${key}`, { count: counts[key] })}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
    </div>
  );
}
