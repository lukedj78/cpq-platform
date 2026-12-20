"use client";

import { Alert, AlertDescription } from "@cpq-platform/ui/components/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@cpq-platform/ui/components/alert-dialog";
import { Button } from "@cpq-platform/ui/components/button";
import { Checkbox } from "@cpq-platform/ui/components/checkbox";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@cpq-platform/ui/components/item";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useId, useState, useSyncExternalStore, useTransition } from "react";
import { publishPackAction } from "../actions";

export type PublishFacts = {
  packId: string;
  name: string;
  version: number;
  products: string[];
  checks: number;
  passed: number;
  /** The warnings' sentences, as the report words them: confirmed together with one tick. */
  warnings: string[];
};

// The dialog sits once at the page's root, never inside the alert that holds a trigger: it is drawn
// where it is placed, so it would take that alert's tone (its edge, its muted words).
let opened = false;
const listeners = new Set<() => void>();
function setOpened(next: boolean) {
  opened = next;
  for (const l of listeners) l();
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Opens P29's dialog, wherever the page placed it. */
export function PublishPackButton({ version, size }: { version: number; size?: "bar" }) {
  const t = useTranslations("PlatformPacks.publish");
  return (
    <Button size={size} onClick={() => setOpened(true)}>
      {t("button", { version })}
    </Button>
  );
}

/**
 * Board P29. Publishing checks the version again with the engine running now; a version with
 * warnings is published only once the operator confirms having read them.
 */
export function PublishPackDialog({ facts }: { facts: PublishFacts }) {
  const t = useTranslations("PlatformPacks.publish");
  const router = useRouter();
  const id = useId();
  const open = useSyncExternalStore(
    subscribe,
    () => opened,
    () => false,
  );
  const setOpen = setOpened;
  const [confirmed, setConfirmed] = useState(false);
  const [refusal, setRefusal] = useState<"confirm" | "generic" | null>(null);
  const [pending, start] = useTransition();
  const { name, version, products, checks, passed, warnings } = facts;
  const blocked = warnings.length > 0 && !confirmed;
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setRefusal(null);
      }}
    >
      <AlertDialogContent size="form">
        <AlertDialogMedia>
          <Icon name="package" />
        </AlertDialogMedia>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("title", { name, version })}</AlertDialogTitle>
          <AlertDialogDescription className="md:sr-only">{t("phone")}</AlertDialogDescription>
        </AlertDialogHeader>
        <DescriptionList className="max-md:hidden">
          <DescriptionItem term={t("products")} mono={false}>
            {t("productsValue", { count: products.length, list: products.join(", ").toLocaleLowerCase("it") })}
          </DescriptionItem>
          <DescriptionItem term={t("checks")} mono={false}>
            {warnings.length
              ? t("checksWarnings", { checks, passed, count: warnings.length })
              : t("checksValue", { checks, passed })}
          </DescriptionItem>
          <DescriptionItem term={t("visible")} mono={false}>
            {t("visibleValue")}
          </DescriptionItem>
        </DescriptionList>
        {warnings.length ? (
          <Item variant="outline" size="confirm">
            <Checkbox
              size="sm"
              checked={confirmed}
              onCheckedChange={(v) => setConfirmed(v === true)}
              aria-labelledby={`${id}-title`}
              aria-describedby={`${id}-detail`}
            />
            <ItemContent>
              <ItemTitle id={`${id}-title`}>{t("confirm", { count: warnings.length })}</ItemTitle>
              <ItemDescription id={`${id}-detail`} size="caption">
                {warnings.join(" ")}
              </ItemDescription>
            </ItemContent>
          </Item>
        ) : null}
        <AlertDialogDescription size="note" className="max-md:hidden">
          {t("immutable", { next: version + 1 })}
        </AlertDialogDescription>
        {refusal ? (
          <Alert variant="destructive" inset>
            <AlertDescription>{t(`refused.${refusal}`)}</AlertDescription>
          </Alert>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
          <AlertDialogAction
            disabled={pending || blocked}
            onClick={(e) => {
              e.preventDefault();
              start(async () => {
                const r = await publishPackAction(facts.packId, version, confirmed);
                if (r.ok || r.reason === "failed" || r.reason === "conflict") {
                  // A version that no longer passes keeps its new report: the page shows it.
                  setOpen(false);
                  router.refresh();
                  return;
                }
                setRefusal(r.reason === "confirm" ? "confirm" : "generic");
              });
            }}
          >
            {t("button", { version })}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
