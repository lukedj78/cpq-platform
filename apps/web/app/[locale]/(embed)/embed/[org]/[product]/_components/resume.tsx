"use client";

import type { Selections } from "@cpq-platform/engine";
import { Button } from "@cpq-platform/ui/components/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { Item, ItemContent, ItemMedia } from "@cpq-platform/ui/components/item";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { useIsMobile } from "@cpq-platform/ui/hooks/use-mobile";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { completeCode } from "@/lib/configuration-code";
import { SHARE_PARAM, shareToken } from "@/lib/widget/share";
import { resumeWidgetAction } from "../actions";

/**
 * Board H7: the code of the confirmation email opens the widget on its choices again, as a shared link does (H9): the
 * engine checks them on the product as it is today, and says which are to be made again.
 */
export function Resume({
  organizationSlug,
  productKey,
  describe,
}: {
  organizationSlug: string;
  productKey: string;
  /** The found choices in a line, to recognize them: "Pergola PB-300 · 4.000 mm · RAL 7016". */
  describe: (s: Selections) => string;
}) {
  const t = useTranslations("Widget");
  const phone = useIsMobile();
  const [open, setOpen] = useState(false);
  const [found, setFound] = useState<Selections | null>(null);
  const [error, setError] = useState<"notFound" | "failed" | null>(null);
  const [pending, start] = useTransition();
  const asked = useRef("");

  const look = (code: string) => {
    asked.current = code;
    setFound(null);
    setError(null);
    start(async () => {
      const r = await resumeWidgetAction({ organizationSlug, productKey, code }).catch(() => undefined);
      // A later code was typed meanwhile: its answer is the one that counts.
      if (asked.current !== code) return;
      if (r) setFound(r);
      else setError(r === null ? "notFound" : "failed");
    });
  };
  const resume = () => {
    if (!found) return;
    const url = new URL(window.location.href);
    url.searchParams.set(SHARE_PARAM, shareToken(found));
    window.location.assign(url);
  };

  return (
    <>
      <Button variant="link" size="inline" className="self-start" onClick={() => setOpen(true)}>
        {t("resumeOpen")}
      </Button>
      <ResponsiveDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          setFound(null);
          setError(null);
        }}
        size="form-narrow"
        title={t("resumeTitle")}
        closeLabel={t("close")}
        footer={
          <>
            <Button variant="outline" size="lg" className="max-md:hidden" onClick={() => setOpen(false)}>
              {t("cancel")}
            </Button>
            <Button size={phone ? "bar" : "lg"} disabled={!found || pending} onClick={resume}>
              {t("resume")}
            </Button>
          </>
        }
      >
        <Field data-invalid={error ? true : undefined}>
          <FieldLabel htmlFor="w-code">{t(phone ? "codeShort" : "code")}</FieldLabel>
          <Input
            id="w-code"
            mono
            autoComplete="off"
            placeholder="CFG-2412-7KQ"
            aria-invalid={error ? true : undefined}
            onChange={(e) => {
              const code = e.target.value;
              if (completeCode(code)) return look(code);
              asked.current = "";
              setFound(null);
              setError(null);
            }}
            onBlur={(e) => {
              if (e.target.value.trim() && !completeCode(e.target.value)) setError("notFound");
            }}
          />
          {error ? (
            <FieldError>{t(error === "notFound" ? "codeNotFound" : "codeFailed")}</FieldError>
          ) : (
            <FieldDescription size="hint">{t("codeWhere")}</FieldDescription>
          )}
        </Field>
        {found ? (
          <Item variant="outline" size="sm" className="max-md:hidden">
            <ItemMedia tone="success">
              <Icon name="circle-check" />
            </ItemMedia>
            <ItemContent>
              <span className="text-body">{describe(found)}</span>
            </ItemContent>
          </Item>
        ) : null}
      </ResponsiveDialog>
    </>
  );
}
