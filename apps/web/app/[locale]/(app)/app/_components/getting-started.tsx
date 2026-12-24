"use client";

import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardAction, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Item, ItemActions, ItemContent, ItemGroup, ItemMedia, ItemTitle } from "@cpq-platform/ui/components/item";
import { Progress } from "@cpq-platform/ui/components/progress";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { useIsMobile } from "@cpq-platform/ui/hooks/use-mobile";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import type { StepState } from "@/lib/server/getting-started";

const COLLAPSED = "getting-started-collapsed";

/**
 * Board B13: the first steps, over the home. On a computer a card in the corner, open until the person reduces it to
 * its button (remembered in this browser); on a phone, where it would cover the page, the button opens it as a drawer.
 */
export function GettingStarted({ steps }: { steps: StepState[] }) {
  const t = useTranslations("GettingStarted");
  const phone = useIsMobile();
  // Unknown until the browser has said what it remembers: nothing flashes open and shut.
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => {
    setOpen(window.innerWidth >= 768 && localStorage.getItem(COLLAPSED) === null);
  }, []);
  if (open === null) return null;
  const done = steps.filter((s) => s.done).length;
  const show = (next: boolean) => {
    if (!phone) {
      if (next) localStorage.removeItem(COLLAPSED);
      else localStorage.setItem(COLLAPSED, "1");
    }
    setOpen(next);
  };
  const list = (
    <>
      <Progress value={(done / steps.length) * 100} aria-label={t("title")} />
      <p className="m-0 text-label leading-normal text-muted-foreground">
        {t("progress", { done, total: steps.length })}
      </p>
      <ItemGroup gap={phone ? 14 : 8}>
        {steps.map((s) => {
          const words = s.name ? t("steps.packNamed", { name: s.name }) : t(`steps.${s.key}`);
          return s.done ? (
            <Item key={s.key} size="step" state="done">
              <ItemMedia variant="check">
                <Icon name="check" />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>
                  <span className="sr-only">{t("doneMark")}</span>
                  {words}
                </ItemTitle>
              </ItemContent>
            </Item>
          ) : (
            <Item key={s.key} size="step">
              <ItemMedia variant="check" />
              <ItemContent>
                <ItemTitle render={<Link href={s.href} />}>{words}</ItemTitle>
              </ItemContent>
              <ItemActions>
                <Icon name="chevron-right" />
              </ItemActions>
            </Item>
          );
        })}
      </ItemGroup>
    </>
  );
  return (
    <>
      {phone ? (
        <ResponsiveDialog open={open} onOpenChange={show} title={t("title")} closeLabel={t("close")}>
          {list}
        </ResponsiveDialog>
      ) : null}
      {!phone && open ? (
        <Card size="guide" role="region" aria-label={t("title")}>
          <CardHeader gap="none">
            <CardTitle>{t("title")}</CardTitle>
            <CardAction>
              <Button variant="ghost" size="icon-sm" aria-label={t("collapse")} onClick={() => show(false)}>
                <Icon name="chevron-down" />
              </Button>
            </CardAction>
          </CardHeader>
          {list}
        </Card>
      ) : null}
      {phone || !open ? (
        <Button
          variant="secondary"
          className="fixed end-6 bottom-6 z-30 max-md:end-4 max-md:bottom-4"
          onClick={() => show(true)}
        >
          <Icon name="circle-check" />
          {t("open", { done, total: steps.length })}
        </Button>
      ) : null}
    </>
  );
}
