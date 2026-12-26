"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@cpq-platform/ui/components/dropdown-menu";
import { Icon } from "@cpq-platform/ui/components/icon";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/** Board F9's «Nuova intervista» (F4.7): an interview is about one product, so it asks which. */
export function NewInterview({ products }: { products: { id: string; name: string }[] }) {
  const t = useTranslations("EveActivity");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger variant="ai" disabled={products.length === 0}>
        <Icon name="mic" />
        {t("interview")}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {products.map((p) => (
          <DropdownMenuItem key={p.id} render={<Link href={`/app/products/${p.id}/interview`} />}>
            {p.name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
