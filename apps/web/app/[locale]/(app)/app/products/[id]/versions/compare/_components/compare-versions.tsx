"use client";

import type { VersionImpact } from "@cpq-platform/services";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { CodeBlock, CodeBlockContent, CodeBlockLine } from "@cpq-platform/ui/components/code-block";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Empty, EmptyDescription, EmptyHeader } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { MapOrList } from "../../../_components/graph-views";
import { ModelFrame } from "../../../_components/model-frame";

export interface VersionOption {
  id: string;
  number: number;
  /** v3 · 77c1e0a */
  label: string;
}

/** One line of the diff, worded on the server; `phone` is its short form (null: not shown on a phone). */
export interface DiffLine {
  variant: "heading" | "added" | "removed" | "changed";
  text: string;
  phone: string | null;
}

/** Wireframe D26: two versions side by side as a diff, and their effect on the configurations saved on the first. */
export function CompareVersions({
  productId,
  code,
  options,
  from,
  to,
  lines,
  impact,
}: {
  productId: string;
  code: string;
  options: VersionOption[];
  /** null: the first version, compared with an empty model. */
  from: string | null;
  to: string | null;
  lines: DiffLine[];
  impact: VersionImpact | null;
}) {
  const t = useTranslations("Compare");
  const locale = useLocale();
  const router = useRouter();
  const name = (id: string | null) => options.find((o) => o.id === id);
  const short = (id: string | null) => (name(id) ? `v${name(id)?.number}` : "—");
  const go = (next: { from?: string | null; to?: string | null }) => {
    const q = new URLSearchParams();
    const f = next.from === undefined ? from : next.from;
    const tt = next.to === undefined ? to : next.to;
    if (f) q.set("from", f);
    if (tt) q.set("to", tt);
    router.push(`/app/products/${productId}/versions/compare?${q}`);
  };
  const exportDiff = () => {
    const text = [`${code} · ${short(from)} → ${short(to)}`, "", ...lines.map((l) => l.text)].join("\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${code}-${short(from)}-${short(to)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const percent = (bp: number) =>
    new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1, signDisplay: "always" })
      .format(bp / 10_000)
      .replace(/\s?%/, " %");

  const diff = (phone: boolean) =>
    lines.length ? (
      <CodeBlock tone="text" variant="muted" size="sm" className={phone ? "md:hidden" : "max-md:hidden"}>
        <CodeBlockContent>
          {lines
            .filter((l) => !phone || l.phone !== null)
            .map((l, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the lines are a fixed rendering of one diff
              <CodeBlockLine key={i} variant={l.variant}>
                {phone ? l.phone : l.text}
              </CodeBlockLine>
            ))}
        </CodeBlockContent>
      </CodeBlock>
    ) : (
      <Empty>
        <EmptyHeader>
          <EmptyDescription>{options.length ? t("none") : t("noVersions")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );

  return (
    <ModelFrame
      productId={productId}
      code={code}
      view="compare"
      compare
      title={t("crumb")}
      via={{ label: t("crumbVersions"), href: `/app/products/${productId}/versions` }}
      detail={`${code} · ${short(from)} → ${short(to)}`}
      tools={
        <>
          <NativeSelect
            aria-label={t("from")}
            mono
            className="w-45"
            value={from ?? ""}
            onChange={(e) => go({ from: e.target.value || null })}
          >
            {from ? null : <NativeSelectOption value="">{t("empty")}</NativeSelectOption>}
            {options.map((o) => (
              <NativeSelectOption key={o.id} value={o.id}>
                {o.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <Icon name="chevron-right" tone="muted" />
          <NativeSelect
            aria-label={t("to")}
            mono
            className="w-45"
            value={to ?? ""}
            onChange={(e) => go({ to: e.target.value, from: null })}
          >
            {options.map((o) => (
              <NativeSelectOption key={o.id} value={o.id}>
                {o.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          {to ? (
            <MapOrList
              view="list"
              onChange={() => {
                const q = new URLSearchParams({ view: "graph", to });
                if (from) q.set("from", from);
                router.push(`/app/products/${productId}/versions/compare?${q}`);
              }}
            />
          ) : null}
        </>
      }
      actions={
        <Button variant="outline" onClick={exportDiff} disabled={!lines.length}>
          <Icon name="download" />
          {t("export")}
        </Button>
      }
      foot={<span>{[name(from)?.label ?? t("empty"), name(to)?.label].filter(Boolean).join(" → ")}</span>}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 max-md:gap-3.5">
        <div className="grid grid-cols-[1.4fr_1fr] items-stretch gap-5 max-md:flex max-md:flex-col max-md:gap-3.5">
          {diff(false)}
          {diff(true)}
          <Card size="board" className="max-md:hidden">
            <CardHeader>
              <CardTitle>{t("impact.title")}</CardTitle>
            </CardHeader>
            <CardContent gap="board">
              {impact ? (
                <DescriptionList>
                  <DescriptionItem term={t("impact.same")}>{impact.same}</DescriptionItem>
                  <DescriptionItem term={t("impact.price")}>
                    {impact.averageChangeBasisPoints === null
                      ? impact.priceChanged
                      : t("impact.priceAverage", {
                          count: impact.priceChanged,
                          average: percent(impact.averageChangeBasisPoints),
                        })}
                  </DescriptionItem>
                  <DescriptionItem term={t("impact.invalid")}>{impact.invalid}</DescriptionItem>
                </DescriptionList>
              ) : (
                <p className="text-muted-foreground">{t("impact.first")}</p>
              )}
            </CardContent>
          </Card>
          {impact ? (
            <DescriptionList className="md:hidden">
              <DescriptionItem term={t("impact.same")}>{impact.same}</DescriptionItem>
              <DescriptionItem term={t("impact.price")}>{impact.priceChanged}</DescriptionItem>
            </DescriptionList>
          ) : null}
        </div>
      </div>
    </ModelFrame>
  );
}
