import { type QuoteRevisionView, quoteService } from "@cpq-platform/services";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Avatar, AvatarFallback } from "@cpq-platform/ui/components/avatar";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Card } from "@cpq-platform/ui/components/card";
import { Icon } from "@cpq-platform/ui/components/icon";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { Tabs, TabsList, TabsTrigger } from "@cpq-platform/ui/components/tabs";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { Link } from "@/i18n/navigation";
import { formatMinor } from "@/lib/model/money";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { since } from "@/lib/time";
import { CompareButton, type CompareSide } from "./_components/revisions";

const variant = {
  draft: "neutral",
  sent: "info",
  accepted: "success",
  declined: "destructive",
  expired: "destructive",
  superseded: "neutral",
} as const;

/** The models a revision moved to, against the one before it: «PB-300 v4», each product once. */
function moved(r: QuoteRevisionView, before: QuoteRevisionView | undefined) {
  if (!before) return [];
  const out = new Map<string, number>();
  for (const p of r.positions) {
    const was = before.positions.find((x) => x.number === p.number);
    if (was && was.productName === p.productName && was.versionNumber !== p.versionNumber)
      out.set(p.productName, p.versionNumber);
  }
  return [...out].map(([name, v]) => `${name} v${v}`);
}

/**
 * Board G16: every revision of a quote (ADR 0022), newest first. Each send freezes one: its prices, model versions and
 * PDF stay as they were. «Confronta» lines a revision up with the one before it.
 */
export default async function QuoteRevisionsPage({ params }: PageProps<"/[locale]/app/quotes/[id]/revisions">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  const [locale, t, tq, format] = await Promise.all([
    getLocale(),
    getTranslations("QuoteRevisions"),
    getTranslations("Quotes"),
    getFormatter(),
  ]);
  const view = await found(quoteService.revisions(getDb(), ctx, id));
  const { revisions } = view;
  const money = (r: QuoteRevisionView, minor: string) => formatMinor(minor, r.currency, locale);
  const now = Date.now();
  const when = (at: Date) =>
    now - at.getTime() < 86_400_000 && new Date(now).toDateString() === at.toDateString()
      ? since(at, locale, now)
      : format.dateTime(at, { day: "numeric", month: "short" });
  const status = (r: QuoteRevisionView) => t(`state.${r.status}`);
  const before = (i: number) => revisions[i + 1];
  const changes = (r: QuoteRevisionView, i: number) => {
    const to = moved(r, before(i));
    return (
      r.note ?? (to.length ? t("recalculated", { models: to.join(", ") }) : r.revision === 1 ? t("first") : t("copy"))
    );
  };
  const side = (r: QuoteRevisionView): CompareSide => ({
    revision: r.revision,
    gross: money(r, r.gross),
    positions: r.positions.map((p) => ({
      number: p.number,
      label: `${p.productName} v${p.versionNumber}`,
      amount: money(r, p.amount),
    })),
  });
  // Each revision against the one before it; the first against the one after.
  const pair = (i: number) => {
    const r = revisions[i];
    const other = before(i) ?? revisions[i - 1];
    if (!r || !other) return null;
    return r.revision < other.revision ? ([side(r), side(other)] as const) : ([side(other), side(r)] as const);
  };
  const [latest, previous] = revisions;
  const why = latest && previous ? moved(latest, previous) : [];
  const initials = (name: string) =>
    name
      .split(/\s+/)
      .map((w) => w[0] ?? "")
      .join("")
      .slice(0, 2)
      .toUpperCase();
  const head = pair(0);

  return (
    <>
      <FramePage
        crumb={[{ label: view.code, href: `/app/quotes/${view.id}` }, t("title")]}
        title={t("title")}
        detail={view.code}
        back={`/app/quotes/${view.id}`}
      />
      <main className="flex min-h-0 flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
        <PageHeader
          className="max-md:hidden"
          eyebrow={t("eyebrow")}
          title={view.code}
          status={<Badge variant={variant[view.status]}>{tq(`state.${view.status}`)}</Badge>}
          description={t("description")}
          actions={
            head && previous && latest ? (
              <CompareButton
                a={head[0]}
                b={head[1]}
                variant="outline"
                label={t("compareTwo", { a: previous.revision, b: latest.revision })}
              />
            ) : null
          }
        />
        <Tabs value="revisions" className="max-md:hidden">
          <TabsList variant="page">
            <TabsTrigger value="positions" render={<Link href={`/app/quotes/${view.id}/edit`} />}>
              {t("tabs.positions")}
            </TabsTrigger>
            <TabsTrigger value="preview" render={<Link href={`/app/quotes/${view.id}`} />}>
              {t("tabs.preview")}
            </TabsTrigger>
            <TabsTrigger value="revisions">{t("tabs.revisions")}</TabsTrigger>
            <TabsTrigger value="activity" disabled>
              {t("tabs.activity")}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <Card padding="none" className="max-md:hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("revision")}</TableHead>
                <TableHead>{t("date")}</TableHead>
                <TableHead>{t("author")}</TableHead>
                <TableHead>{t("changes")}</TableHead>
                <TableHead numeric>{t("total")}</TableHead>
                <TableHead>{t("status")}</TableHead>
                <TableHead>
                  <span className="sr-only">{t("actions")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {revisions.map((r, i) => {
                const p = pair(i);
                return (
                  <TableRow key={r.id}>
                    <TableCell>
                      <Link href={`/app/quotes/${r.id}`} className="font-label text-foreground">
                        {t("rev", { n: r.revision })}
                      </Link>
                    </TableCell>
                    <TableCell mono>{when(r.createdAt)}</TableCell>
                    <TableCell>
                      <span className="flex items-center gap-2">
                        <Avatar size="row">
                          <AvatarFallback>{initials(r.createdBy)}</AvatarFallback>
                        </Avatar>
                        {r.createdBy.split(" ")[0]}
                      </span>
                    </TableCell>
                    <TableCell>{changes(r, i)}</TableCell>
                    <TableCell mono numeric>
                      {money(r, r.gross)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={variant[r.status]}>{status(r)}</Badge>
                    </TableCell>
                    <TableCell>{p ? <CompareButton a={p[0]} b={p[1]} label={t("compare")} /> : null}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
        {why.length && latest && previous ? (
          <Alert variant="neutral" appearance="soft" className="max-md:hidden">
            <Icon name="info" />
            <AlertTitle>{t("whyTitle", { a: previous.revision, b: latest.revision })}</AlertTitle>
            <AlertDescription>{t("why", { models: why.join(", ") })}</AlertDescription>
          </Alert>
        ) : null}
        <ul className="m-0 flex list-none flex-col gap-3.5 p-0 md:hidden">
          {revisions.map((r, i) => (
            <li key={r.id}>
              <Card padding="item" render={<Link href={`/app/quotes/${r.id}`} />}>
                <span className="flex items-center gap-3">
                  <span className="grid min-w-0 flex-1">
                    <span className="font-label text-body">
                      {t("rev", { n: r.revision })} · {status(r).toLowerCase()}
                    </span>
                    <small className="text-caption text-muted-foreground">
                      {when(r.createdAt)} · {changes(r, i)}
                    </small>
                  </span>
                  <span className="font-mono text-body">{money(r, r.gross)}</span>
                </span>
              </Card>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
