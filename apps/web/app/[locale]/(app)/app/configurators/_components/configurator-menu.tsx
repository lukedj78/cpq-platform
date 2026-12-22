"use client";

import type { ConfiguratorContents } from "@cpq-platform/services";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@cpq-platform/ui/components/dropdown-menu";
import { FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon, type IconName } from "@cpq-platform/ui/components/icon";
import { Item, ItemActions, ItemContent, ItemGroup } from "@cpq-platform/ui/components/item";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { changeConfiguratorAction } from "../actions";

/**
 * Board D47: a configurator card's ⋯. With products it archives the line (D47), after showing what it holds and
 * whether the site's widget offers it; empty, it deletes it for good (D47 E).
 */
export function ConfiguratorMenu({
  id,
  name,
  contents,
  size,
}: {
  id: string;
  name: string;
  contents: ConfiguratorContents;
  size?: "icon" | "icon-sm";
}) {
  const t = useTranslations("Configurators.remove");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const empty = contents.products === 0;
  const rows: { icon: IconName; what: string; detail: string }[] = [
    {
      icon: "package",
      what: t("products", { count: contents.products }),
      detail: t("productsDetail", { published: contents.published, drafts: contents.products - contents.published }),
    },
    { icon: "file", what: t("configurations", { count: contents.configurations }), detail: t("configurationsDetail") },
    { icon: "receipt", what: t("quotes", { count: contents.quotes }), detail: t("quotesDetail") },
  ];

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setFailed(false);
      }}
    >
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size={size ?? "icon"} aria-label={t("more", { name })} />}>
          <Icon name="more-horizontal" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem variant="destructive" onClick={() => setOpen(true)}>
            <Icon name={empty ? "trash" : "archive"} />
            {empty ? t("delete") : t("archive")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialogContent variant={empty ? "destructive" : "default"} size="form">
        <AlertDialogMedia>
          <Icon name={empty ? "trash" : "archive"} size={20} />
        </AlertDialogMedia>
        <AlertDialogHeader>
          <AlertDialogTitle>{empty ? t("deleteTitle", { name }) : t("archiveTitle", { name })}</AlertDialogTitle>
          <AlertDialogDescription>{empty ? t("deleteDescription") : t("archiveDescription")}</AlertDialogDescription>
        </AlertDialogHeader>
        {empty ? null : (
          <div className="flex flex-col gap-1.5 max-sm:hidden">
            <FieldLabel render={<span />}>{t("contents")}</FieldLabel>
            <ItemGroup>
              {rows.map((r) => (
                <Item key={r.icon} size="line">
                  <Icon name={r.icon} />
                  <ItemContent>
                    <span>{r.what}</span>
                  </ItemContent>
                  <ItemActions>
                    <span className="text-caption text-muted-foreground">{r.detail}</span>
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
          </div>
        )}
        {contents.onWidget > 0 ? (
          <Alert variant="warning" appearance="soft-tone" inset>
            <Icon name="triangle-alert" />
            <AlertTitle>{t("widgetTitle")}</AlertTitle>
            <AlertDescription>{t("widgetText")}</AlertDescription>
          </Alert>
        ) : null}
        {failed ? <FieldError>{t("failed")}</FieldError> : null}
        <AlertDialogFooter>
          <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={(e) => {
              e.preventDefault();
              start(async () => {
                const r = await changeConfiguratorAction(id, empty ? "delete" : "archive");
                if (!r.ok) return setFailed(true);
                setOpen(false);
                router.refresh();
              });
            }}
          >
            {empty ? t("delete") : t("archive")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** D43's «Archiviati»: an archived configurator back in use. */
export function RestoreConfiguratorButton({ id }: { id: string }) {
  const t = useTranslations("Configurators.remove");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await changeConfiguratorAction(id, "restore");
            if (!r.ok) return setFailed(true);
            router.refresh();
          })
        }
      >
        <Icon name="archive-restore" />
        {t("restore")}
      </Button>
      {failed ? <FieldError>{t("failed")}</FieldError> : null}
    </>
  );
}
