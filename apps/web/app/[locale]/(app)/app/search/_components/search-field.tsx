"use client";

import { Icon } from "@cpq-platform/ui/components/icon";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@cpq-platform/ui/components/input-group";
import { SegmentedControl, SegmentedControlItem } from "@cpq-platform/ui/components/segmented-control";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";

/** Board C24's field and its views: both live in the address, so the server searches and a link keeps the results. */
export function SearchField({ label, query }: { label: string; query: string }) {
  const router = useRouter();
  return (
    <InputGroup className="min-h-11 w-150 max-md:w-full">
      <InputGroupInput
        type="search"
        aria-label={label}
        placeholder={label}
        defaultValue={query}
        onChange={(e) => {
          const q = e.target.value.trim();
          router.replace(q ? `/app/search?q=${encodeURIComponent(q)}` : "/app/search");
        }}
      />
      <InputGroupAddon>
        <Icon name="search" />
      </InputGroupAddon>
    </InputGroup>
  );
}

export function SearchViews({
  label,
  view,
  views,
}: {
  label: string;
  view: string;
  views: { value: string; label: string }[];
}) {
  const router = useRouter();
  const params = useSearchParams();
  return (
    <SegmentedControl<string>
      className="self-start max-md:hidden"
      aria-label={label}
      value={view}
      onValueChange={(value) => {
        const next = new URLSearchParams(params);
        if (value && value !== "all") next.set("view", value);
        else next.delete("view");
        router.replace(`/app/search?${next}`);
      }}
    >
      {views.map((v) => (
        <SegmentedControlItem key={v.value} value={v.value}>
          {v.label}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}
