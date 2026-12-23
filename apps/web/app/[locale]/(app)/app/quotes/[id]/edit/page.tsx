import { configurationService, dataTableService, QUOTE_VALIDITY_DAYS, quoteService } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Icon } from "@cpq-platform/ui/components/icon";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { PaperThumb } from "@cpq-platform/ui/components/paper";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { Link } from "@/i18n/navigation";
import { formatMinor } from "@/lib/model/money";
import { quoteSummary } from "@/lib/quote/quote-data";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { AddExtraButton, AddPositionButton, ExtraActions, PositionActions } from "./_components/positions";

const variant = {
  draft: "neutral",
  sent: "info",
  accepted: "success",
  declined: "destructive",
  expired: "destructive",
} as const;

/**
 * Board G13: the quote's positions, each a saved configuration frozen with its quantity (ADR 0021), and the totals
 * they make. While the quote is a draft, positions are added (from the list or by code), their quantity changed and
 * removed; once sent, the page only shows them.
 */
export default async function QuoteEditorPage({ params }: PageProps<"/[locale]/app/quotes/[id]/edit">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  const [locale, t, tq, format] = await Promise.all([
    getLocale(),
    getTranslations("QuoteEditor"),
    getTranslations("Quotes"),
    getFormatter(),
  ]);
  const db = getDb();
  const quote = await found(quoteService.editor(db, ctx, id));
  const draft = quote.status === "draft";
  const choices = draft
    ? (await configurationService.list(db, ctx))
        .filter((c) => c.gross !== null)
        .map((c) => ({ id: c.id, label: `${c.code} · ${c.name} · ${c.productName}` }))
    : [];
  // G13 «Da tabella dati»: the tables with a money column (F5.2.5).
  const tables = draft ? await dataTableService.extraChoices(db, ctx).catch(() => []) : [];
  const money = (minor: string | bigint) => formatMinor(minor.toString(), quote.currency, locale);
  // The price of one, as the board writes it; the totals multiply by the quantity.
  const net = (p: (typeof quote.positions)[number]) => BigInt(p.breakdown.net);
  const { totals } = quote;
  const first = quote.positions[0];
  const vatRate = BigInt(totals.net) > 0n ? Number((BigInt(totals.vat) * 1000n) / BigInt(totals.net)) / 10 : 0;
  const until = quote.expiresAt ?? new Date(quote.createdAt.getTime() + QUOTE_VALIDITY_DAYS * 86_400_000);
  const who = quote.customerName ?? quote.title;
  const eyebrow = [
    t("eyebrow"),
    who,
    t("validUntil", { date: format.dateTime(until, { day: "numeric", month: "short" }) }),
  ]
    .filter(Boolean)
    .join(" · ");
  const preview = `/app/quotes/${id}`;
  const addButtons = draft ? (
    <div className="flex gap-2 px-4 py-3 max-md:hidden">
      <AddPositionButton quoteId={id} choices={choices} />
      <AddPositionButton quoteId={id} choices={choices} byCode />
      <AddExtraButton quoteId={id} tables={tables} />
    </div>
  ) : null;

  return (
    <>
      <FramePage
        crumb={quote.code}
        title={quote.code}
        detail={`${who} · ${tq(`state.${quote.status}`)}`}
        back={preview}
      />
      <main className="flex min-h-0 flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
        <PageHeader
          className="max-md:hidden"
          eyebrow={eyebrow}
          title={quote.code}
          status={<Badge variant={variant[quote.status]}>{tq(`state.${quote.status}`)}</Badge>}
          actions={
            <>
              <Button variant="outline" render={<Link href={preview} />}>
                <Icon name="eye" />
                {t("preview")}
              </Button>
              {draft ? (
                <Button render={<Link href={preview} />}>
                  <Icon name="send" />
                  {t("send")}
                </Button>
              ) : null}
            </>
          }
        />
        <div className="flex items-start gap-5 max-md:flex-col max-md:items-stretch max-md:gap-3.5">
          <div className="min-w-0 flex-1 max-md:hidden">
            <Card padding="none">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("position")}</TableHead>
                    <TableHead>{t("configuration")}</TableHead>
                    <TableHead numeric>{t("quantityShort")}</TableHead>
                    <TableHead numeric>{t("amount")}</TableHead>
                    <TableHead>
                      <span className="sr-only">{t("actions")}</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {quote.positions.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell mono>{p.number}</TableCell>
                      <TableCell>
                        <span className="flex items-center gap-3">
                          <PaperThumb>
                            <Icon name="image" />
                          </PaperThumb>
                          <span className="grid">
                            <span className="font-label text-foreground">{p.productName}</span>
                            <small className="text-caption text-muted-foreground">{quoteSummary(p, locale)}</small>
                            <small className="font-mono text-caption text-muted-foreground">
                              {p.configurationCode}
                            </small>
                          </span>
                        </span>
                      </TableCell>
                      <TableCell mono numeric>
                        {p.quantity}
                      </TableCell>
                      <TableCell mono numeric>
                        {money(net(p))}
                      </TableCell>
                      <TableCell>
                        {draft ? (
                          <PositionActions
                            positionId={p.id}
                            number={p.number}
                            quantity={p.quantity}
                            canRemove={p.number > 1}
                          />
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))}
                  {quote.extras.length ? (
                    <TableRow tone="muted">
                      <TableCell colSpan={5}>
                        <span className="font-mono text-mono-label text-muted-foreground uppercase">{t("extras")}</span>
                      </TableCell>
                    </TableRow>
                  ) : null}
                  {quote.extras.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell>
                        <Icon name="plus" />
                      </TableCell>
                      <TableCell>
                        <span className="grid">
                          <span className="font-label text-foreground">{e.label}</span>
                          <small className="text-caption text-muted-foreground">
                            {e.detail ?? t("freeLineDetail")}
                          </small>
                        </span>
                      </TableCell>
                      <TableCell mono numeric>
                        {e.quantity}
                      </TableCell>
                      <TableCell mono numeric>
                        {money(e.amount)}
                      </TableCell>
                      <TableCell>{draft ? <ExtraActions extraId={e.id} label={e.label} /> : null}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {addButtons}
            </Card>
          </div>
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0 md:hidden">
            {quote.positions.map((p) => (
              <li key={p.id}>
                <Card padding="item">
                  <span className="flex items-center gap-3">
                    <PaperThumb>
                      <Icon name="image" />
                    </PaperThumb>
                    <span className="grid min-w-0 flex-1">
                      <span className="font-label text-body">
                        {p.number}. {p.productName}
                      </span>
                      <small className="text-caption text-muted-foreground">
                        {t("quantityOf", { quantity: p.quantity })}
                      </small>
                    </span>
                    <span className="font-mono text-label">{money(net(p))}</span>
                  </span>
                </Card>
              </li>
            ))}
          </ul>
          {quote.extras.length ? (
            <Card size="board" className="md:hidden">
              <CardHeader>
                <CardTitle>{t("extras")}</CardTitle>
              </CardHeader>
              <CardContent>
                <DescriptionList>
                  {quote.extras.map((e) => (
                    <DescriptionItem key={e.id} term={e.label}>
                      {money(e.net)}
                    </DescriptionItem>
                  ))}
                </DescriptionList>
              </CardContent>
            </Card>
          ) : null}
          <Card size="board" className="w-85 flex-none max-md:w-auto">
            <CardHeader>
              <CardTitle>{t("total")}</CardTitle>
            </CardHeader>
            <CardContent gap="board" className="flex flex-col">
              <DescriptionList>
                <DescriptionItem term={t("positions")} className="max-md:hidden">
                  {money(totals.positions)}
                </DescriptionItem>
                {quote.extras.length ? (
                  <DescriptionItem term={t("extras")} className="max-md:hidden">
                    {money(totals.extras)}
                  </DescriptionItem>
                ) : null}
                <DescriptionItem term={t("taxable")}>{money(totals.net)}</DescriptionItem>
                <DescriptionItem term={t("vat", { rate: vatRate })} className="max-md:hidden">
                  {money(totals.vat)}
                </DescriptionItem>
                <DescriptionItem term={t("totalWithVat")} className="md:hidden">
                  {money(totals.gross)}
                </DescriptionItem>
              </DescriptionList>
              <span className="flex items-baseline justify-between max-md:hidden">
                <span className="text-muted-foreground">{t("total")}</span>
                <span className="font-mono text-figure">{money(totals.gross)}</span>
              </span>
              {first ? (
                <span className="max-md:hidden">
                  <Badge variant="success">
                    <Icon name="check" />
                    {t("engine", { version: first.versionNumber, sha: first.documentSha256.slice(0, 7) })}
                  </Badge>
                </span>
              ) : null}
              <p className="m-0 text-caption text-muted-foreground max-md:hidden">{t("frozen")}</p>
            </CardContent>
          </Card>
        </div>
        {draft ? (
          <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
            <AddPositionButton quoteId={id} choices={choices} size="bar" short />
            <Button size="bar" render={<Link href={preview} />}>
              <Icon name="send" />
              {t("sendShort")}
            </Button>
          </div>
        ) : null}
      </main>
    </>
  );
}
