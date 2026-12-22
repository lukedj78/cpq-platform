"use client";

import { Icon } from "@cpq-platform/ui/components/icon";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@cpq-platform/ui/components/input-group";
import { SegmentedControl, SegmentedControlItem } from "@cpq-platform/ui/components/segmented-control";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@cpq-platform/ui/components/select";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";

type Option = { value: string; label: string };

/**
 * The boards' list toolbar (D1, G1, G5): a search, the views with their counts, an order. Everything lives in the
 * URL (`q`, `view`, `sort`), so the server filters and a link keeps the list as it was.
 */
export function ListToolbar({
  search,
  query,
  views,
  view,
  viewsLabel,
  sort,
}: {
  /** `short`: the phone's shorter placeholder; without it the phone has no search (G5). */
  search: { label: string; short?: string };
  query: string;
  views: Option[];
  view: string;
  viewsLabel: string;
  sort?: { label: string; value: string; options: Option[] };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const fallbackView = views[0]?.value ?? "";
  const go = (key: string, value: string, fallback: string) => {
    const next = new URLSearchParams(params.toString());
    if (value === fallback) next.delete(key);
    else next.set(key, value);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  };
  return (
    <div
      className={
        search.short ? "flex flex-wrap items-center gap-2.5" : "flex flex-wrap items-center gap-2.5 max-md:hidden"
      }
    >
      {/* The phone boards say it shorter, in a taller field. */}
      {(search.short ? (["wide", "phone"] as const) : (["wide"] as const)).map((size) => (
        <InputGroup key={size} className={size === "wide" ? "w-80 max-md:hidden" : "min-h-11 w-full md:hidden"}>
          <InputGroupInput
            type="search"
            aria-label={search.label}
            placeholder={size === "wide" ? search.label : search.short}
            defaultValue={query}
            onChange={(e) => go("q", e.target.value.trim(), "")}
          />
          <InputGroupAddon>
            <Icon name="search" />
          </InputGroupAddon>
        </InputGroup>
      ))}
      {/* No views: only the search (G6). */}
      {views.length ? (
        <SegmentedControl<string>
          size="field"
          className="max-md:hidden"
          aria-label={viewsLabel}
          value={view}
          onValueChange={(value) => go("view", value ?? fallbackView, fallbackView)}
        >
          {views.map((option) => (
            <SegmentedControlItem key={option.value} value={option.value}>
              {option.label}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      ) : null}
      {sort ? (
        // The kit's select, not the system's list: the order opens as a menu like every other one (D1).
        <Select
          items={sort.options}
          value={sort.value}
          onValueChange={(value) => go("sort", value ?? "", sort.options[0]?.value ?? "")}
        >
          <SelectTrigger aria-label={sort.label} gap={8} className="ms-auto min-w-0 max-md:hidden">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sort.options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}
    </div>
  );
}
