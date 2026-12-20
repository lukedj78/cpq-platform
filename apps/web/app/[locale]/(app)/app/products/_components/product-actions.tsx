"use client";

import { Button } from "@cpq-platform/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@cpq-platform/ui/components/dropdown-menu";
import { Icon } from "@cpq-platform/ui/components/icon";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/** The row's ⋯ on the catalogue (D1): a menu, not a link, with the product's own actions. */
export function ProductActions({ id, name, published }: { id: string; name: string; published: boolean }) {
  const t = useTranslations("Products");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={t("moreActions", { name })} />}>
        <Icon name="more-horizontal" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem render={<Link href={`/app/products/${id}`} />}>
          <Icon name="pencil" />
          {t("actions.open")}
        </DropdownMenuItem>
        {published ? (
          <DropdownMenuItem render={<Link href={`/app/configure/${id}`} />}>
            <Icon name="play" />
            {t("actions.configure")}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
