"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { Icon } from "@cpq-platform/ui/components/icon";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { createPriceListAction } from "../actions";

/**
 * D30's «Nuovo listino», and D31's «Duplica» with `from`: a draft under a free name, opened on D31 to set its terms
 * and name. Nothing applies until it is saved.
 */
export function NewPriceListButton({
  names,
  from,
  size,
}: {
  /** The names in use, to pick a free one. */
  names: string[];
  from?: { id: string; name: string };
  size?: "bar";
}) {
  const t = useTranslations("PriceLists");
  const router = useRouter();
  const [pending, start] = useTransition();
  const stem = from ? t("copyOf", { name: from.name }) : t("newName");
  const free = (n: number): string => {
    const name = n === 1 ? stem : `${stem} ${n}`;
    return names.includes(name) ? free(n + 1) : name;
  };
  return (
    <Button
      size={size}
      variant={from ? "outline" : undefined}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await createPriceListAction({ name: free(1), ...(from ? { from: from.id } : {}) });
          if (r.ok) router.push(`/app/price-lists/${r.id}`);
        })
      }
    >
      <Icon name={from ? "copy" : "plus"} />
      {from ? t("duplicate") : t("new")}
    </Button>
  );
}
