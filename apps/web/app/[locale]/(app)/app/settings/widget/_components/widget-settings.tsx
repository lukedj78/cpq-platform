"use client";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { Checkbox } from "@cpq-platform/ui/components/checkbox";
import { CodeBlock, CodeBlockContent } from "@cpq-platform/ui/components/code-block";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@cpq-platform/ui/components/input-group";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { Switch } from "@cpq-platform/ui/components/switch";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { saveWidgetSettingsAction } from "../actions";

type Product = { id: string; key: string; name: string; code: string };
type Settings = { showPrice: boolean; productIds: string[]; allowedDomains: string[] };

/** The tag to paste on the customer's site (H1 by widget.js), for the first product the widget offers. */
function snippet(origin: string, org: string, product: string | undefined, lang: string) {
  return `<script src="${origin}/widget.js"\n  data-org="${org}" data-product="${product ?? ""}"\n  data-lang="${lang}" async></script>`;
}

/**
 * Wireframe C8: which products the widget offers, the sites that may show it, the tag to paste and whether the
 * customer sees the indicative price. Every change is saved as it is made; the widget is on while it offers a
 * product.
 */
export function WidgetSettings({
  products,
  initial,
  origin,
  organizationSlug,
  locale,
}: {
  products: Product[];
  initial: Settings;
  origin: string;
  organizationSlug: string;
  locale: string;
}) {
  const t = useTranslations("WidgetSettings");
  const [settings, setSettings] = useState(initial);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<{ field: "domains" | "general"; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [, start] = useTransition();

  const offered = products.filter((p) => settings.productIds.includes(p.id));
  const first = offered[0];
  const code = snippet(origin, organizationSlug, first?.key, locale);
  const preview = first ? `${origin}/${locale}/embed/${organizationSlug}/${first.key}` : undefined;

  const save = (next: Settings, onError?: () => void) => {
    const before = settings;
    setSettings(next);
    start(async () => {
      const r = await saveWidgetSettingsAction(next);
      if (r.ok) {
        setSettings({
          showPrice: r.settings.showPrice,
          productIds: r.settings.productIds,
          allowedDomains: r.settings.allowedDomains,
        });
        setError(null);
        return;
      }
      setSettings(before);
      onError?.();
      setError(
        r.code === "invalid" && !r.field
          ? { field: "domains", text: t("domainError") }
          : { field: "general", text: t("saveError") },
      );
    });
  };

  const addDomain = () => {
    const value = draft.trim();
    if (!value) return;
    setDraft("");
    save({ ...settings, allowedDomains: [...settings.allowedDomains, value] }, () => setDraft(value));
  };

  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-5 max-md:hidden">
        <div className="flex flex-col gap-6">
          <FieldSet gap={18}>
            <FieldLegend variant="label">{t("products")}</FieldLegend>
            <div className="flex flex-col gap-3.5">
              {products.map((p) => (
                <Field key={p.id} orientation="horizontal" gap={10}>
                  <Checkbox
                    id={`w-product-${p.id}`}
                    checked={settings.productIds.includes(p.id)}
                    onCheckedChange={(on) =>
                      save({
                        ...settings,
                        productIds: on
                          ? [...settings.productIds, p.id]
                          : settings.productIds.filter((id) => id !== p.id),
                      })
                    }
                  />
                  <FieldLabel htmlFor={`w-product-${p.id}`} weight="regular">
                    {p.name}
                  </FieldLabel>
                </Field>
              ))}
            </div>
          </FieldSet>
          <Field data-invalid={error?.field === "domains" || undefined}>
            <FieldLabel htmlFor="w-domain">{t("domains")}</FieldLabel>
            <InputGroup>
              <InputGroupInput
                id="w-domain"
                value={draft}
                placeholder={settings.allowedDomains.length ? "" : t("domainPlaceholder")}
                aria-describedby="w-domain-hint"
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    addDomain();
                  }
                  if (e.key === "Backspace" && !draft && settings.allowedDomains.length)
                    save({ ...settings, allowedDomains: settings.allowedDomains.slice(0, -1) });
                }}
                onBlur={addDomain}
              />
              {settings.allowedDomains.length ? (
                <InputGroupAddon>
                  {settings.allowedDomains.map((d) => (
                    <Badge
                      key={d}
                      variant="neutral"
                      title={t("removeDomain", { domain: d })}
                      render={
                        <button
                          type="button"
                          aria-label={t("removeDomain", { domain: d })}
                          onClick={() =>
                            save({ ...settings, allowedDomains: settings.allowedDomains.filter((x) => x !== d) })
                          }
                        />
                      }
                    >
                      {d}
                    </Badge>
                  ))}
                </InputGroupAddon>
              ) : null}
            </InputGroup>
            {error?.field === "domains" ? (
              <FieldError>{error.text}</FieldError>
            ) : (
              <FieldDescription id="w-domain-hint" size="hint">
                {t(settings.allowedDomains.length ? "domainsHint" : "noDomains")}
              </FieldDescription>
            )}
          </Field>
          <Field>
            <FieldLabel htmlFor="w-recipients">{t("recipients")}</FieldLabel>
            <NativeSelect id="w-recipients" className="w-full" aria-disabled title={t("soon")}>
              <NativeSelectOption>{t("allSales")}</NativeSelectOption>
            </NativeSelect>
          </Field>
          {error?.field === "general" ? (
            <Alert variant="destructive" live>
              <AlertDescription>{error.text}</AlertDescription>
            </Alert>
          ) : null}
        </div>
        <div className="flex flex-col gap-3.5">
          <Field gap={12}>
            <FieldLabel render={<span />}>{t("code")}</FieldLabel>
            <CodeBlock variant="inverted" size="snippet">
              <CodeBlockContent wrap>{code}</CodeBlockContent>
            </CodeBlock>
          </Field>
          <span className="flex gap-2">
            <Button variant="outline" onClick={copy} disabled={!first}>
              <Icon name={copied ? "check" : "copy"} />
              {copied ? t("copied") : t("copy")}
            </Button>
            {preview ? (
              <Button variant="outline" render={<a href={preview} target="_blank" rel="noreferrer" />}>
                <Icon name="eye" />
                {t("preview")}
              </Button>
            ) : null}
          </span>
          <Alert appearance="soft">
            <Icon name="info" />
            <AlertTitle>{t("price")}</AlertTitle>
            <AlertDescription>{t("priceHint")}</AlertDescription>
            <AlertAction>
              <Switch
                aria-label={t("price")}
                checked={settings.showPrice}
                onCheckedChange={(on) => save({ ...settings, showPrice: on })}
              />
            </AlertAction>
          </Alert>
        </div>
      </div>

      {/* The phone: what the widget offers and where, the tag, and the two ways out (board C8 phone). */}
      <div className="flex flex-1 flex-col gap-3.5 md:hidden">
        <Card size="board">
          <CardHeader>
            <CardTitle>{t("products")}</CardTitle>
          </CardHeader>
          <CardContent>
            <DescriptionList>
              {products.map((p) => (
                <DescriptionItem key={p.id} term={p.code} mono={false}>
                  {settings.productIds.includes(p.id) ? t("yes") : t("no")}
                </DescriptionItem>
              ))}
            </DescriptionList>
          </CardContent>
        </Card>
        <Card size="board">
          <CardHeader>
            <CardTitle>{t("domainsShort")}</CardTitle>
          </CardHeader>
          <CardContent>
            {settings.allowedDomains.length ? (
              <DescriptionList>
                {settings.allowedDomains.map((d) => (
                  <DescriptionItem key={d} term={d} mono={false}>
                    {t("allowed")}
                  </DescriptionItem>
                ))}
              </DescriptionList>
            ) : (
              <p className="m-0 text-label text-muted-foreground">{t("noDomains")}</p>
            )}
          </CardContent>
        </Card>
        <CodeBlock variant="inverted" size="snippet">
          <CodeBlockContent wrap>{code}</CodeBlockContent>
        </CodeBlock>
        <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7">
          <Button variant="outline" size="bar" onClick={copy} disabled={!first}>
            <Icon name={copied ? "check" : "copy"} />
            {copied ? t("copied") : t("copy")}
          </Button>
          {preview ? (
            <Button size="bar" render={<a href={preview} target="_blank" rel="noreferrer" />}>
              {t("previewShort")}
            </Button>
          ) : null}
        </div>
      </div>
    </>
  );
}
