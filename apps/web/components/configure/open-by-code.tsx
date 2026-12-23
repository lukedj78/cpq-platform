"use client";

import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Field, FieldDescription, FieldError, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { Item, ItemContent, ItemTitle } from "@cpq-platform/ui/components/item";
import { ResponsiveDialog } from "@cpq-platform/ui/components/responsive-dialog";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useId, useRef, useState, useTransition } from "react";
import { type FoundConfiguration, findConfigurationAction } from "@/app/[locale]/(app)/app/configurations/actions";
import { createQuoteAction } from "@/app/[locale]/(app)/app/quotes/actions";
import { useRouter } from "@/i18n/navigation";
import { formatMinor } from "@/lib/model/money";

const FORM = "open-by-code";

/** What a typed code reads as once its look-alikes are put right: a full code is worth asking the server about. */
const complete = (text: string) =>
  /^CFG\d{4}[0-9A-Z]{3,6}$/.test(text.toUpperCase().replace(/[\s-]/g, "").replace(/[IL]/g, "1").replace(/O/g, "0"));

/**
 * Board G14 «Apri da codice»: the code a customer read out, or the widget's email gave, opens the configuration it
 * names. The engine prices it today on its own version and, when there is one, on the latest: the seller sees what
 * changed before opening it (on its own version, as it was) or making a quote of it.
 */
export function OpenByCode({ sells, short = false, size }: { sells: boolean; short?: boolean; size?: "bar" }) {
  const t = useTranslations("OpenByCode");
  const format = useFormatter();
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [found, setFound] = useState<FoundConfiguration | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const asked = useRef("");

  const look = (code: string) => {
    asked.current = code;
    setError(null);
    start(async () => {
      const r = await findConfigurationAction(code);
      // A later code was typed meanwhile: its answer is the one that counts.
      if (asked.current !== code) return;
      if (r.ok) setFound(r.found);
      else {
        setFound(null);
        setError(t(r.code === "not_found" ? "notFound" : "failed"));
      }
    });
  };
  /** Without VAT, as the configurator and the list show it: the row says so. */
  const money = (net: string | null, currency: string | null) =>
    net !== null && currency ? formatMinor(net, currency, locale) : t("noPrice");
  const quote = () =>
    found &&
    start(async () => {
      const r = await createQuoteAction(found.id);
      if (r.ok) router.push(`/app/quotes/${r.id}`);
      else setError(t("cannotQuote"));
    });
  const difference =
    found?.latest?.net && found.own.net && found.latest.currency === found.own.currency
      ? BigInt(found.latest.net) - BigInt(found.own.net)
      : null;

  return (
    <>
      <Button variant="outline" size={size} onClick={() => setOpen(true)}>
        <Icon name="qr-code" />
        {short ? t("short") : t("open")}
      </Button>
      {open ? (
        <ResponsiveDialog
          open={open}
          onOpenChange={setOpen}
          media={<Icon name="qr-code" />}
          title={t("open")}
          size="form"
          footer={
            <>
              <Button variant="outline" className="max-md:hidden" onClick={() => setOpen(false)}>
                {t("cancel")}
              </Button>
              {sells ? (
                <Button variant="outline" disabled={!found || pending} onClick={quote}>
                  <Icon name="file-text" />
                  {t("toQuote")}
                </Button>
              ) : null}
              <Button type="submit" form={FORM} disabled={pending}>
                {found ? t("toConfigurator") : t("find")}
              </Button>
            </>
          }
        >
          <form
            id={FORM}
            className="flex flex-col gap-3.5"
            action={(form) => {
              const code = String(form.get("code") ?? "");
              if (found && asked.current === code) router.push(`/app/configurations/${found.id}`);
              else look(code);
            }}
          >
            <Field data-invalid={error ? true : undefined}>
              <FieldLabel htmlFor={`${id}-code`}>{t("code")}</FieldLabel>
              <Input
                id={`${id}-code`}
                name="code"
                mono
                required
                autoFocus
                autoComplete="off"
                placeholder="CFG-2412-7KQ"
                aria-invalid={error ? true : undefined}
                onChange={(e) => {
                  setFound(null);
                  setError(null);
                  if (complete(e.target.value)) look(e.target.value);
                }}
              />
              {error ? <FieldError>{error}</FieldError> : <FieldDescription size="hint">{t("hint")}</FieldDescription>}
            </Field>
            {found ? (
              <Item variant="muted">
                <ItemContent>
                  <ItemTitle>
                    {found.productName} · {found.name}
                    <Badge variant="neutral">{t("madeWith", { number: found.own.number })}</Badge>
                  </ItemTitle>
                  <DescriptionList>
                    <DescriptionItem term={t("customer")} mono={false}>
                      {found.customer ?? t("nobody")}
                    </DescriptionItem>
                    <DescriptionItem term={t("origin")} mono={false}>
                      {t(found.source === "widget" ? "fromWidget" : "fromTeam", {
                        date: format.dateTime(new Date(found.createdAt), { day: "numeric", month: "short" }),
                      })}
                    </DescriptionItem>
                    <DescriptionItem term={t("priceOn", { number: found.own.number })}>
                      {money(found.own.net, found.own.currency)}
                    </DescriptionItem>
                    {found.latest ? (
                      <DescriptionItem term={t("priceOnLatest", { number: found.latest.number })}>
                        {money(found.latest.net, found.latest.currency)}
                      </DescriptionItem>
                    ) : null}
                  </DescriptionList>
                </ItemContent>
              </Item>
            ) : null}
            {found?.latest ? (
              <Alert variant="warning" inset>
                <Icon name="triangle-alert" />
                <AlertTitle>{t("newerTitle", { number: found.own.number })}</AlertTitle>
                <AlertDescription>
                  {t(
                    difference === null
                      ? "newerNoPrice"
                      : difference > 0n
                        ? "newerMore"
                        : difference < 0n
                          ? "newerLess"
                          : "newerSame",
                    {
                      latest: found.latest.number,
                      own: found.own.number,
                      amount:
                        difference !== null && found.own.currency
                          ? formatMinor(
                              (difference < 0n ? -difference : difference).toString(),
                              found.own.currency,
                              locale,
                            )
                          : "",
                    },
                  )}
                </AlertDescription>
              </Alert>
            ) : null}
          </form>
        </ResponsiveDialog>
      ) : null}
    </>
  );
}
