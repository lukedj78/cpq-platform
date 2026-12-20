"use client";

import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { ToggleGroup, ToggleGroupItem } from "@cpq-platform/ui/components/toggle-group";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { AUDIT_CHANNELS, AUDIT_PERIODS } from "@/lib/audit-text";

/** Board C7's filters, all in the URL: person, origin, period on a computer; the origins as chips on a phone. */
export function AuditFilters({
  people,
  who,
  origin,
  days,
}: {
  people: { id: string; name: string }[];
  who: string;
  origin: string;
  days: number;
}) {
  const t = useTranslations("Audit");
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const go = (key: string, value: string, fallback: string) => {
    const next = new URLSearchParams(search.toString());
    next.delete("event");
    if (value === fallback) next.delete(key);
    else next.set(key, value);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  return (
    <>
      <div className="flex flex-wrap gap-2 max-md:hidden">
        <NativeSelect aria-label={t("filterWho")} value={who} onChange={(e) => go("who", e.target.value, "")}>
          <NativeSelectOption value="">{t("everyone")}</NativeSelectOption>
          {people.map((p) => (
            <NativeSelectOption key={p.id} value={p.id}>
              {p.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect aria-label={t("filterOrigin")} value={origin} onChange={(e) => go("origin", e.target.value, "")}>
          <NativeSelectOption value="">{t("allOrigins")}</NativeSelectOption>
          {AUDIT_CHANNELS.map((c) => (
            <NativeSelectOption key={c} value={c}>
              {t(`origins.${c}`)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label={t("filterPeriod")}
          value={String(days)}
          onChange={(e) => go("days", e.target.value, "7")}
        >
          {AUDIT_PERIODS.map((d) => (
            <NativeSelectOption key={d} value={String(d)}>
              {d === 0 ? t("allTime") : t("lastDays", { count: d })}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <ToggleGroup<string>
        className="md:hidden"
        variant="filter"
        spacing={1.5}
        aria-label={t("filterOrigin")}
        value={[origin || "all"]}
        onValueChange={(value) => value[0] && go("origin", value[0] === "all" ? "" : value[0], "")}
      >
        {(["all", "ui", "eve", "api", "mcp"] as const).map((c) => (
          <ToggleGroupItem key={c} value={c}>
            {c === "all" ? t("all") : t(`origins.${c}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </>
  );
}
