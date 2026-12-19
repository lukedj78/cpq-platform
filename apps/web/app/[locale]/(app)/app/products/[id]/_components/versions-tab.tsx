"use client";

import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@cpq-platform/ui/components/item";
import { useTranslations } from "next-intl";

export interface VersionRow {
  id: string;
  number: number;
  note: string | null;
  publishedAt: string;
}

/** Wireframe D11: version history. */
export function VersionsTab({ versions }: { versions: VersionRow[] }) {
  const t = useTranslations("Studio");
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
        </Item>
      ))}
    </ItemGroup>
  );
}
