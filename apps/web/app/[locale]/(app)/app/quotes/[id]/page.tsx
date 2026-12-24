import { quoteOpening, toLocale } from "@cpq-platform/email";
import { type QuoteView, quoteService } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Icon } from "@cpq-platform/ui/components/icon";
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
import { Link } from "@/i18n/navigation";
import { formatMinor } from "@/lib/model/money";
import { quoteData, quoteSummary } from "@/lib/quote/quote-data";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { QuoteOutcome, SendQuoteBarButton, SendQuoteCard } from "./_components/send-quote";
import { quoteLabels } from "./quote-labels";
import { NewRevisionButton } from "./revisions/_components/revisions";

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
  const [locale, t, tr, format] = await Promise.all([
    getLocale(),
    getTranslations("Quotes"),
    getTranslations("QuoteRevisions"),
    getFormatter(),
  ]);
  const quote = await found(quoteService.get(getDb(), ctx, id));
  const labels = await quoteLabels(locale, quote.versionNumber, quote.documentSha256.slice(0, 12));
  const d = quoteData(quote, locale, labels);
  const sha = quote.documentSha256.slice(0, 7);
  const summary = quoteSummary(quote, locale);
  const b = quote.breakdown;
  const vatRate =
    BigInt(quote.totals.net) > 0n ? Number((BigInt(quote.totals.vat) * 1000n) / BigInt(quote.totals.net)) / 10 : 0;
  const unit = formatMinor(b.unitNet, b.currency, locale);
  const time = (at: Date) => format.dateTime(at, { timeStyle: "short" });
  const pdf = `/${locale}/app/quotes/${id}/pdf`;
  const sending = {
    quoteId: quote.id,
    code: d.code,
    pdf,
    canSend: quote.status === "draft" || quote.status === "expired",
    reproducible: quote.reproducible,
    opening: quoteOpening(toLocale(locale), {
      customer: quote.customer?.name ?? quote.title,
      productName: quote.productName,
    }),
    to: quote.customerEmail,
  };
  // ADR 0022: the latest revision of a sent quote gets a new one; a draft is edited as it is.
  const revisable =
    quote.latest && (quote.status === "sent" || quote.status === "declined" || quote.status === "expired");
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
            <>
              {quote.revision > 1 || !quote.latest ? (
                <Button variant="outline" render={<Link href={`/app/quotes/${id}/revisions`} />}>
                  <Icon name="layers" />
                  {tr("list")}
                </Button>
              ) : null}
              {revisable ? (
                <NewRevisionButton quoteId={quote.id} />
              ) : quote.status === "draft" ? (
                // Only a draft changes: once sent, the quote stays as the customer received it.
                <Button variant="outline" render={<Link href={`/app/quotes/${id}/edit`} />}>
                  <Icon name="pencil" />
                  {t("edit")}
                </Button>
              ) : null}
            </>
          }
        />
        <div className="flex min-h-0 flex-1 gap-6 max-md:flex-col max-md:gap-3.5">
          <PaperStage className="md:flex-1">
            <Paper className="max-md:hidden">
              <PaperHeader>
                <div>
                  <PaperTitle>{d.issuer}</PaperTitle>
                  {d.issuerVat ? <PaperMeta>{`${labels.vatNumber} ${d.issuerVat}`}</PaperMeta> : null}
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
              {d.positions.length ? (
                d.positions.map((p) => (
                  <PaperRow key={p.number}>
                    <PaperThumb>
                      <Icon name="image" />
                    </PaperThumb>
                    <div className="flex-1">
                      <strong className="font-label">
                        {p.number}. {p.product}
                      </strong>
                      <PaperMeta>{p.summary}</PaperMeta>
                    </div>
                    <PaperAmount>{p.quantity} ×</PaperAmount>
                    <PaperAmount column>{p.amount}</PaperAmount>
                  </PaperRow>
                ))
              ) : (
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
              )}
              {d.extras.map((e) => (
                <PaperRow key={e.label}>
                  <div className="flex-1">
                    <strong className="font-label">{e.label}</strong>
                  </div>
                  <PaperAmount>{e.quantity} ×</PaperAmount>
                  <PaperAmount column>{e.amount}</PaperAmount>
                </PaperRow>
              ))}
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
            <SendQuoteCard {...sending} />
            <Card size="board">
              <CardHeader>
                <CardTitle>{t("statusTitle")}</CardTitle>
              </CardHeader>
              <CardContent gap="board" className="flex flex-col">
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
                {quote.status === "sent" ? <QuoteOutcome quoteId={quote.id} /> : null}
              </CardContent>
            </Card>
          </div>
        </div>
        <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
          {quote.status === "sent" ? (
            // Sent, waiting for the answer: the bar records it; the PDF stays a tap away as an icon (G4 Sp).
            <>
              <Button
                variant="outline"
                size="icon-bar"
                aria-label={t("pdf")}
                render={<a href={pdf} download={`${d.code}.pdf`} />}
              >
                <Icon name="download" />
              </Button>
              <QuoteOutcome quoteId={quote.id} bar />
            </>
          ) : (
            <>
              <Button variant="outline" size="bar" render={<a href={pdf} download={`${d.code}.pdf`} />}>
                <Icon name="download" />
                {t("pdf")}
              </Button>
              <SendQuoteBarButton {...sending} />
            </>
          )}
        </div>
      </main>
    </>
  );
}
