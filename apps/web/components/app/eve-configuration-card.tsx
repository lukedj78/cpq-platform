"use client";

import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardHeader } from "@cpq-platform/ui/components/card";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Icon } from "@cpq-platform/ui/components/icon";
import { useTranslations } from "next-intl";

/**
 * Board G9 (F4.9): a configuration eve proposed, as the engine reads it on top of the choices made: the values, whether
 * they hold together, the new price, where they come from. The person applies it or discards it; eve never does.
 */
export function EveConfigurationCard({
  rows,
  status,
  price,
  source,
  outcome,
  onApply,
  onDiscard,
}: {
  rows: [string, string][];
  status: "valid" | "validWithWarnings" | "incomplete" | "invalid";
  price: string | null;
  source: string;
  /** Once the person answered: applied or discarded. */
  outcome: "applied" | "discarded" | null;
  onApply: () => void;
  onDiscard: () => void;
}) {
  const t = useTranslations("EveConfigure");
  const holds = status === "valid" || status === "validWithWarnings";
  return (
    <Card variant="ai-outline" size="xs" padding="drawing" gap="xs" data-testid="eve-configuration">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Badge variant="ai">
            <Icon name="sparkles" />
            {t("proposal")}
          </Badge>
          <Badge variant={holds ? "success" : status === "incomplete" ? "neutral" : "warning"}>
            {holds ? <Icon name="check" /> : null}
            {t(`status.${status}`)}
          </Badge>
        </div>
      </CardHeader>
      {/* Board G9: the rows ruled and touching, so the list stands in the card itself rather than in its content. */}
      <DescriptionList variant="proposal">
        {rows.map(([term, value]) => (
          <DescriptionItem key={term} term={term} mono>
            {value}
          </DescriptionItem>
        ))}
        {price ? (
          <DescriptionItem term={t("price")} mono>
            {price}
          </DescriptionItem>
        ) : null}
      </DescriptionList>
      <small className="text-caption text-muted-foreground">{t("source", { source })}</small>
      {/* Board G9: the buttons straight under the source, with no rule of the footer's above them. */}
      <div className="flex items-center gap-2">
        {outcome ? (
          <Badge variant={outcome === "applied" ? "success" : "neutral"}>{t(outcome)}</Badge>
        ) : (
          <>
            <Button variant="outline" onClick={onDiscard}>
              {t("discard")}
            </Button>
            <Button disabled={status === "invalid"} onClick={onApply}>
              {t("apply", { count: rows.length })}
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}
