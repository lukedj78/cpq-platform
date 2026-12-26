import { can, type EveRun, type EveRunStatus, eveRunsService, modelService } from "@cpq-platform/services";
import { Badge, type BadgeVariant } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Stat, StatDescription, StatLabel, StatValue } from "@cpq-platform/ui/components/stat";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { sinceDay } from "@/lib/time";
import { NewInterview } from "./_components/new-interview";

const tone: Record<EveRunStatus, BadgeVariant> = {
  running: "info",
  paused: "ai",
  awaiting: "warning",
  done: "success",
  failed: "destructive",
};

/** What came of a piece of work, as the board writes it: «12 proposte · 2 domande». Documents count in the figures. */
const order = ["proposals", "questions", "answers", "commands", "tests"] as const;

/**
 * Board F9: what eve did and what waits for a decision (F4.1.6), with this month's documents and cost (F4.1.5). eve
 * proposes, the engine checks, a person approves: the page reads eve's work, it decides nothing. Uploading
 * from here has no page yet (F4.2): its button keeps its place, off.
 */
export default async function EveActivityPage() {
  const ctx = await getServiceContext();
  if (!can(ctx, "model:edit")) notFound();
  const db = getDb();
  const [t, locale, runs, summary, products] = await Promise.all([
    getTranslations("EveActivity"),
    getLocale(),
    eveRunsService.list(db, ctx),
    eveRunsService.summary(db, ctx),
    modelService.listProducts(db, ctx),
  ]);
  const now = new Date();
  // Today's work by its time, as the board writes it («08:40»); older work by its day («ieri», «2 gg fa»).
  const day = new Intl.DateTimeFormat("en-CA", { dateStyle: "short" });
  const today = (d: Date) => day.format(d) === day.format(now);
  const time = new Intl.DateTimeFormat(locale, { timeStyle: "short" });
  const month = new Intl.DateTimeFormat(locale, { month: "long" }).format(now);
  const cost = summary.costThisMonth[0];
  const money = (micros: number, currency: string) =>
    new Intl.NumberFormat(locale, { style: "currency", currency }).format(micros / 1_000_000);
  const result = (r: EveRun) =>
    order
      .filter((k) => (r.result[k] ?? 0) > 0)
      .map((k) => t(`result.${k}`, { count: r.result[k] ?? 0 }))
      .join(" · ") || "—";
  const rows = runs.map((r) => ({
    id: r.id,
    title: t(`kind.${r.kind}`),
    subject: r.subject,
    code: r.product ? productCode(r.product.key) : "—",
    status: r.status,
    // Where a person decides on it: the product's review (board F3), its interview (F12) or its tests (E5).
    href: !r.product
      ? null
      : r.kind === "documents"
        ? `/app/products/${r.product.id}/ai-review`
        : r.kind === "interview"
          ? `/app/products/${r.product.id}/interview`
          : r.kind === "tests"
            ? `/app/products/${r.product.id}?tab=tests`
            : null,
    result: result(r),
    when: today(r.updatedAt) ? time.format(r.updatedAt) : sinceDay(r.updatedAt, locale, now.getTime()),
  }));

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <PageHeader
        className="max-md:hidden"
        title={t("title")}
        description={t("description")}
        actions={
          <>
            <Button variant="outline" aria-disabled title={t("soon")}>
              <Icon name="upload" />
              {t("upload")}
            </Button>
            <NewInterview products={products.map((p) => ({ id: p.id, name: p.name }))} />
          </>
        }
      />
      <div className="grid grid-cols-4 gap-4 max-md:hidden">
        <Card padding="figure">
          <Stat size="card">
            <StatLabel>{t("stats.awaiting")}</StatLabel>
            <StatValue>{summary.awaiting}</StatValue>
            <StatDescription>{t("stats.awaitingDetail", { count: summary.awaiting })}</StatDescription>
          </Stat>
        </Card>
        <Card padding="figure">
          <Stat size="card">
            <StatLabel>{t("stats.questions")}</StatLabel>
            <StatValue>{summary.openQuestions}</StatValue>
          </Stat>
        </Card>
        <Card padding="figure">
          <Stat size="card">
            <StatLabel>{t("stats.documents")}</StatLabel>
            <StatValue>{summary.documentsThisMonth}</StatValue>
          </Stat>
        </Card>
        <Card padding="figure">
          <Stat size="card">
            <StatLabel>{t("stats.cost", { month })}</StatLabel>
            <StatValue>{cost ? money(cost.micros, cost.currency) : money(0, "USD")}</StatValue>
            {summary.costThisMonth.length > 1 ? (
              <StatDescription>
                {summary.costThisMonth
                  .slice(1)
                  .map((c) => money(c.micros, c.currency))
                  .join(" · ")}
              </StatDescription>
            ) : null}
          </Stat>
        </Card>
      </div>
      {rows.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <ul className="flex flex-col gap-3.5 md:hidden">
            {rows.map((r) => (
              <li key={r.id}>
                <Card
                  padding="row"
                  gap="md"
                  className="flex-row items-center justify-between"
                  {...(r.href ? { render: <Link href={r.href} /> } : {})}
                >
                  <span className="grid min-w-0">
                    <span className="font-label">{r.title}</span>
                    <span className="text-caption text-muted-foreground">
                      {r.code} · {r.result}
                    </span>
                  </span>
                  <Badge variant={tone[r.status]}>{t(`status.${r.status}`)}</Badge>
                </Card>
              </li>
            ))}
          </ul>
          <div className="max-md:hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("columns.activity")}</TableHead>
                  <TableHead>{t("columns.product")}</TableHead>
                  <TableHead>{t("columns.status")}</TableHead>
                  <TableHead>{t("columns.result")}</TableHead>
                  <TableHead>{t("columns.when")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id} linked={r.href !== null}>
                    <TableCell>
                      <span className="grid">
                        {r.href ? (
                          <Link href={r.href} className="font-label">
                            {r.title}
                          </Link>
                        ) : (
                          <span className="font-label">{r.title}</span>
                        )}
                        <span className="text-caption text-muted-foreground">{r.subject}</span>
                      </span>
                    </TableCell>
                    <TableCell>{r.code}</TableCell>
                    <TableCell>
                      <Badge variant={tone[r.status]}>{t(`status.${r.status}`)}</Badge>
                    </TableCell>
                    <TableCell>{r.result}</TableCell>
                    <TableCell mono>{r.when}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </main>
  );
}
