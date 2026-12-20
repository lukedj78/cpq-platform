import { type QuoteView, quoteService } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Field, FieldLabel } from "@cpq-platform/ui/components/field";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Input } from "@cpq-platform/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@cpq-platform/ui/components/native-select";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import {
  Paper,
  PaperAmount,
  PaperBox,
  PaperFooter,
  PaperHeader,
  PaperMeta,
  PaperRow,
  PaperStage,
  PaperThumb,
  PaperTitle,
  PaperTotals,
} from "@cpq-platform/ui/components/paper";
import {
  Timeline,
  TimelineItem,
  TimelineMarker,
  TimelineTime,
  TimelineTitle,
} from "@cpq-platform/ui/components/timeline";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { formatMinor } from "@/lib/model/money";
import { quoteData } from "@/lib/quote/quote-data";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { quoteLabels } from "./quote-labels";

type T = Awaited<ReturnType<typeof getTranslations<"Quotes">>>;

function StatusBadge({ quote, t }: { quote: QuoteView; t: T }) {
  const variant = {
    draft: "neutral",
    sent: "info",
    accepted: "success",
    declined: "destructive",
    expired: "destructive",
  } as const;
  return <Badge variant={variant[quote.status]}>{t(`state.${quote.status}`)}</Badge>;
}

/** Wireframe G4: the quote as it will print, how to send it, and where it stands. */
export default async function QuotePage({ params }: PageProps<"/[locale]/app/quotes/[id]">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  const [locale, t, format] = await Promise.all([getLocale(), getTranslations("Quotes"), getFormatter()]);
  const quote = await quoteService.get(getDb(), ctx, id);
  const labels = await quoteLabels(locale, quote.versionNumber, quote.documentSha256.slice(0, 12));
  const d = quoteData(quote, locale, labels);
  const sha = quote.documentSha256.slice(0, 7);
  const summary = d.values.map((v) => v.value).join(" · ");
  const b = quote.breakdown;
  const vatRate = BigInt(b.net) > 0n ? Number((BigInt(b.vat) * 1000n) / BigInt(b.net)) / 10 : 0;
  const unit = formatMinor(b.unitNet, b.currency, locale);
  const time = (at: Date) => format.dateTime(at, { timeStyle: "short" });
  const pdf = `/${locale}/app/quotes/${id}/pdf`;
  const waiting = quote.status === "draft" ? t("waitingSend") : quote.status === "sent" ? t("waitingAnswer") : null;

  return (
    <>
      <FramePage crumb={[d.code, t("previewShort")]} title={d.code} detail={t("previewShort")} back="/app/quotes" />
      <main className="flex min-h-0 flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
        <PageHeader
          className="max-md:hidden"
          eyebrow={t("preview")}
          title={d.code}
          status={
            <>
              <StatusBadge quote={quote} t={t} />
              <Badge
                variant={quote.reproducible ? "neutral" : "destructive"}
                title={t("reproducibleHelp", { hash: d.versionHash })}
              >
                {quote.reproducible ? t("reproducible") : t("notReproducible")}
              </Badge>
            </>
          }
          actions={
            <Button variant="outline" aria-disabled title={t("soon")}>
              <Icon name="pencil" />
              {t("edit")}
            </Button>
          }
        />
        <div className="flex min-h-0 flex-1 gap-6 max-md:flex-col max-md:gap-3.5">
          <PaperStage className="md:flex-1">
            <Paper className="max-md:hidden">
              <PaperHeader>
                <div>
                  <PaperTitle>{d.issuer}</PaperTitle>
                </div>
                <div className="text-right">
                  <PaperMeta variant="label">{labels.quote}</PaperMeta>
                  <div className="font-mono text-label">{d.code}</div>
                  <PaperMeta>{format.dateTime(d.issuedAt, { dateStyle: "medium" })}</PaperMeta>
                </div>
              </PaperHeader>
              <PaperBox>
                <strong className="font-label">{d.title}</strong>
              </PaperBox>
              <PaperRow>
                <PaperThumb>
                  <Icon name="image" />
                </PaperThumb>
                <div className="flex-1">
                  <strong className="font-label">1. {d.product}</strong>
                  <PaperMeta>{summary}</PaperMeta>
                </div>
                <PaperAmount>{b.quantity} ×</PaperAmount>
                <PaperAmount column>{unit}</PaperAmount>
              </PaperRow>
              <PaperTotals>
                <span>
                  {labels.net} <PaperAmount>{d.net}</PaperAmount>
                </span>
                <span>
                  {labels.vat} {new Intl.NumberFormat(locale).format(Math.round(vatRate))} %{" "}
                  <PaperAmount>{d.vat}</PaperAmount>
                </span>
                <strong>{d.gross}</strong>
              </PaperTotals>
              <PaperFooter>
                {t("computedWith", { product: d.product, version: d.version, sha, page: 1, pages: 1 })}
              </PaperFooter>
            </Paper>
            <Paper size="thumb" className="md:hidden">
              <PaperTitle>{d.issuer}</PaperTitle>
              <PaperAmount>{d.code}</PaperAmount>
              <PaperRow>
                <span>1. {d.product}</span>
                <PaperAmount>{d.net}</PaperAmount>
              </PaperRow>
              <PaperTotals>
                <strong>{d.gross}</strong>
              </PaperTotals>
            </Paper>
          </PaperStage>
          <DescriptionList className="md:hidden">
            <DescriptionItem term={t("status")} mono={false}>
              {t(`state.${quote.status}`)}
            </DescriptionItem>
            <DescriptionItem term={t("engine")}>
              v{d.version} · {sha}
            </DescriptionItem>
          </DescriptionList>
          <div className="flex w-90 flex-none flex-col gap-4 max-md:hidden">
            <Card size="board">
              <CardHeader>
                <CardTitle>{t("sending")}</CardTitle>
              </CardHeader>
              <CardContent gap="board" className="flex flex-col">
                <Field>
                  <FieldLabel htmlFor="quote-to">{t("to")}</FieldLabel>
                  <Input id="quote-to" type="email" placeholder={t("toPlaceholder")} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="quote-template">{t("template")}</FieldLabel>
                  <NativeSelect id="quote-template" className="w-full">
                    <NativeSelectOption>{t("templateStandard")}</NativeSelectOption>
                  </NativeSelect>
                </Field>
                <span className="flex gap-2">
                  <Button variant="outline" render={<a href={pdf} download={`${d.code}.pdf`} />}>
                    <Icon name="download" />
                    {t("download")}
                  </Button>
                  <Button aria-disabled title={t("soon")}>
                    <Icon name="send" />
                    {t("send")}
                  </Button>
                </span>
              </CardContent>
            </Card>
            <Card size="board">
              <CardHeader>
                <CardTitle>{t("statusTitle")}</CardTitle>
              </CardHeader>
              <CardContent>
                <Timeline variant="log">
                  <TimelineItem>
                    <TimelineMarker />
                    <TimelineTitle>{t("createdBy", { name: quote.createdBy.split(" ")[0] ?? "" })}</TimelineTitle>
                    <TimelineTime>{time(quote.createdAt)}</TimelineTime>
                  </TimelineItem>
                  <TimelineItem status="complete">
                    <TimelineMarker />
                    <TimelineTitle>{t("priced", { version: d.version })}</TimelineTitle>
                    <TimelineTime>{time(quote.createdAt)}</TimelineTime>
                  </TimelineItem>
                  {quote.events.map((e) => (
                    <TimelineItem key={`${e.kind}-${e.at.getTime()}`} status="complete">
                      <TimelineMarker />
                      <TimelineTitle>{t(`event.${e.kind}`, { name: e.by.split(" ")[0] ?? "" })}</TimelineTitle>
                      <TimelineTime>{time(e.at)}</TimelineTime>
                    </TimelineItem>
                  ))}
                  {waiting ? (
                    <TimelineItem status="upcoming">
                      <TimelineMarker />
                      <TimelineTitle>{waiting}</TimelineTitle>
                      <TimelineTime>—</TimelineTime>
                    </TimelineItem>
                  ) : null}
                </Timeline>
              </CardContent>
            </Card>
          </div>
        </div>
        <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
          <Button variant="outline" size="bar" render={<a href={pdf} download={`${d.code}.pdf`} />}>
            <Icon name="download" />
            {t("pdf")}
          </Button>
          <Button size="bar" aria-disabled title={t("soon")}>
            <Icon name="send" />
            {t("send")}
          </Button>
        </div>
      </main>
    </>
  );
}
