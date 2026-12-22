"use client";

import type { DraftDiagnostic } from "@cpq-platform/engine";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@cpq-platform/ui/components/item";
import { useTranslations } from "next-intl";

/** Wireframe D25: the engine's verdict, live after every change; on the map (D3) each finding opens its element. */
export function Diagnostics({
  diagnostics,
  onOpen,
}: {
  diagnostics: DraftDiagnostic[];
  onOpen?: (d: DraftDiagnostic) => void;
}) {
  const t = useTranslations("Studio");
  if (diagnostics.length === 0) return <p className="text-sm text-muted-foreground">{t("noDiagnostics")}</p>;
  return (
    <ItemGroup>
      {diagnostics.map((d) => (
        <Item key={`${d.code}-${d.where ?? ""}-${d.message}`} size="xs">
          <ItemContent>
            <ItemTitle>
              <Badge variant={d.level === "error" ? "destructive" : "outline"}>{d.code}</Badge>
              {d.where && onOpen ? (
                <Button variant="link" size="inline" onClick={() => onOpen(d)}>
                  {d.where}
                </Button>
              ) : d.where ? (
                <code className="font-mono text-xs">{d.where}</code>
              ) : null}
            </ItemTitle>
            <ItemDescription>{d.message}</ItemDescription>
          </ItemContent>
        </Item>
      ))}
    </ItemGroup>
  );
}
