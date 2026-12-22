import { type QuoteRow, quoteService, quoteSummary } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Stat, StatDescription, StatGroup, StatLabel, StatValue } from "@cpq-platform/ui/components/stat";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { getLocale, getTranslations } from "next-intl/server";
import { ListToolbar } from "@/components/app/list-toolbar";
import { Link } from "@/i18n/navigation";
import { formatMinor } from "@/lib/model/money";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { onDay } from "@/lib/time";

type View = "all" | "draft" | "sent" | "accepted";
type T = Awaited<ReturnType<typeof getTranslations<"Quotes">>>;

const DAY = 86_400_000;
const inView = (r: QuoteRow, view: View) => view === "all" || r.status === view;

/** Where a quote stands; a sent one that expires within a week says so. */
function StatusBadge({ r, t, now }: { r: QuoteRow; t: T; now: Date }) {
  if (r.status === "sent" && r.expiresAt && r.expiresAt.getTime() - now.getTime() <= 7 * DAY) {
    const days = Math.max(1, Math.floor((r.expiresAt.getTime() - now.getTime()) / DAY));
    return <Badge variant="warning">{t("state.expiring", { days })}</Badge>;
  }
  const variant = {
    draft: "neutral",
    sent: "info",
    accepted: "success",
    declined: "destructive",
    expired: "destructive",
  } as const;
  return <Badge variant={variant[r.status]}>{t(`state.${r.status}`)}</Badge>;
}

/** Wireframe G5: the organization's quotes, newest first, with the figures that matter over them. */
export default async function QuotesPage({ searchParams }: PageProps<"/[locale]/app/quotes">) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const views: View[] = ["all", "draft", "sent", "accepted"];
  const view = (views as string[]).includes(one(params.view)) ? (one(params.view) as View) : "all";
  const query = one(params.q).trim().toLowerCase();

  const ctx = await getServiceContext();
  const [t, locale] = await Promise.all([getTranslations("Quotes"), getLocale()]);
  const now = new Date();
  const all = await found(quoteService.list(getDb(), ctx, now));
  const summary = quoteSummary(all, now);
  const rows = all
    .filter((r) => inView(r, view))
    .filter((r) => !query || r.code.toLowerCase().includes(query) || r.title.toLowerCase().includes(query));
  const money = (minor: string, currency: string) => formatMinor(minor, currency, locale);
  const whole = (minor: string, currency: string) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
      useGrouping: "always",
    }).format(BigInt(minor) / 100n);

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <PageHeader
        className="max-md:hidden"
        title={t("title")}
        description={t("description")}
        actions={
          <>
            <Button variant="outline" aria-disabled title={t("soon")}>
              <Icon name="download" />
              {t("export")}
            </Button>
            <Button render={<Link href="/app/configure" />}>
              <Icon name="plus" />
              {t("new")}
            </Button>
          </>
        }
      />
      {all.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <StatGroup aria-label={t("kpi.label")} className="max-md:hidden">
            <Card padding="figure">
              <Stat size="card">
                <StatLabel>{t("kpi.open")}</StatLabel>
                <StatValue>{summary.open}</StatValue>
                <StatDescription>
                  {t("kpi.openTotal", { total: whole(summary.openTotal, summary.currency) })}
                </StatDescription>
              </Stat>
            </Card>
            <Card padding="figure">
              <Stat size="card">
                <StatLabel>{t("kpi.sentThisMonth")}</StatLabel>
                <StatValue>{summary.sentThisMonth}</StatValue>
              </Stat>
            </Card>
            <Card padding="figure">
              <Stat size="card">
                <StatLabel>{t("kpi.acceptance")}</StatLabel>
                <StatValue>
                  {summary.acceptance === null
                    ? "—"
                    : new Intl.NumberFormat(locale, { style: "percent" }).format(summary.acceptance)}
                </StatValue>
                <StatDescription>{t("kpi.acceptanceWindow")}</StatDescription>
              </Stat>
            </Card>
            <Card padding="figure">
              <Stat size="card">
                <StatLabel>{t("kpi.expiring")}</StatLabel>
                <StatValue>{summary.expiringThisWeek}</StatValue>
              </Stat>
            </Card>
          </StatGroup>
          <ListToolbar
            search={{ label: t("search") }}
            query={query}
            viewsLabel={t("views")}
            views={views.map((key) => ({
              value: key,
              label: t(`view.${key}`, { count: all.filter((r) => inView(r, key)).length }),
            }))}
            view={view}
          />
          {rows.length === 0 ? <p className="m-0 text-label text-muted-foreground">{t("noRows")}</p> : null}
          <ul className="flex flex-col gap-3.5 md:hidden">
            {rows.map((r) => (
              <li key={r.id}>
                <Card padding="item" gap="xs" render={<Link href={`/app/quotes/${r.id}`} />}>
                  <span className="flex items-start justify-between gap-2">
                    <code className="font-mono text-label">{r.code}</code>
                    <StatusBadge r={r} t={t} now={now} />
                  </span>
                  <span className="font-label text-body">{r.title}</span>
                  <span className="flex justify-between gap-2 text-caption text-muted-foreground">
                    <span>
                      {t("positionsCount", { count: r.positions })} · {onDay(r.updatedAt, locale)}
                    </span>
                    <span className="font-mono text-foreground">{money(r.gross, r.currency)}</span>
                  </span>
                </Card>
              </li>
            ))}
          </ul>
          {rows.length ? (
            <div className="max-md:hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("code")}</TableHead>
                    <TableHead>{t("customer")}</TableHead>
                    <TableHead numeric>{t("positions")}</TableHead>
                    <TableHead>{t("status")}</TableHead>
                    <TableHead numeric>{t("gross")}</TableHead>
                    <TableHead>{t("updated")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.id} linked>
                      <TableCell mono>
                        <Link href={`/app/quotes/${r.id}`} className="text-foreground hover:underline">
                          {r.code}
                        </Link>
                      </TableCell>
                      <TableCell>{r.title}</TableCell>
                      <TableCell numeric mono>
                        {r.positions}
                      </TableCell>
                      <TableCell>
                        <StatusBadge r={r} t={t} now={now} />
                      </TableCell>
                      <TableCell numeric mono>
                        {money(r.gross, r.currency)}
                      </TableCell>
                      <TableCell>
                        <span className="text-muted-foreground">{onDay(r.updatedAt, locale)}</span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : null}
          <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
            <Button size="bar" render={<Link href="/app/configure" />}>
              <Icon name="plus" />
              {t("new")}
            </Button>
          </div>
        </>
      )}
    </main>
  );
}
