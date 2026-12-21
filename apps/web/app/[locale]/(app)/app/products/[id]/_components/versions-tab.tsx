"use client";

import { buttonClass } from "@cpq-platform/ui/components/button-variants";
import { Icon } from "@cpq-platform/ui/components/icon";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@cpq-platform/ui/components/item";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useStudio } from "./studio-context";

export interface VersionRow {
  id: string;
  number: number;
  note: string | null;
  publishedAt: string;
}

/** Wireframe D11: version history, each version compared with the one before it (D26). */
export function VersionsTab({ versions }: { versions: VersionRow[] }) {
  const t = useTranslations("Studio");
  const { productId } = useStudio();
  if (versions.length === 0) return <p className="py-4 text-sm text-muted-foreground">{t("versionsEmpty")}</p>;
  return (
    <ItemGroup>
      {versions.map((v) => (
        <Item key={v.id} variant="outline">
          <ItemContent>
            <ItemTitle>{t("version", { number: v.number })}</ItemTitle>
            <ItemDescription>
              {t("publishedAt", { date: v.publishedAt })}
              {v.note ? ` · ${v.note}` : ""}
            </ItemDescription>
          </ItemContent>
          <ItemActions>
            <Link
              href={`/app/products/${productId}/versions/compare?to=${v.id}`}
              className={buttonClass({ variant: "ghost", size: "sm" })}
            >
              <Icon name="arrow-right-left" />
              {t("compare")}
            </Link>
          </ItemActions>
        </Item>
      ))}
    </ItemGroup>
  );
}
