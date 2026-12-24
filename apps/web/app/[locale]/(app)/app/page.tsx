import {
  can,
  modelService,
  type QuoteRow,
  quoteService,
  siteRequestService,
  webhookService,
} from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@cpq-platform/ui/components/card";
import { Icon, type IconName } from "@cpq-platform/ui/components/icon";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@cpq-platform/ui/components/item";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Stat, StatDescription, StatGroup, StatLabel, StatValue } from "@cpq-platform/ui/components/stat";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { formatMinor } from "@/lib/model/money";
import { productCode } from "@/lib/product-code";
import { getAuth } from "@/lib/server/auth";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { gettingStarted } from "@/lib/server/getting-started";
import { shortName } from "@/lib/short-name";
import { AccountActions } from "./_components/account-actions";
import { GettingStarted } from "./_components/getting-started";

const DAY = 86_400_000;
const monthOf = (d: Date) => d.getFullYear() * 12 + d.getMonth();

/** When a quote stopped being open: accepted or declined on its last event, expired on its expiry. */
const closedAt = (r: QuoteRow) =>
  r.status === "accepted" || r.status === "declined" ? r.updatedAt : r.status === "expired" ? r.expiredAt : null;

/** The share of the quotes closed in a month that were accepted, null when none closed. */
function acceptance(rows: QuoteRow[], month: number) {
  const closed = rows.filter((r) => {
    const at = closedAt(r);
    return at !== null && monthOf(at) === month;
  });
  return closed.length ? closed.filter((r) => r.status === "accepted").length / closed.length : null;
}

const badge = {
  draft: "neutral",
  sent: "info",
  accepted: "success",
  declined: "destructive",
  expired: "destructive",
} as const;

interface Todo {
  key: string;
  icon: IconName;
  tone?: "warning" | "brand";
  href: string;
  title: ReactNode;
  detail: string;
}

/** Wireframe C1: the organization's day at a glance: the figures, what waits on someone, the latest quotes. */
export default async function AppHome() {
  const requestHeaders = await headers(); // first: makes the route dynamic before the database is touched
  const ctx = await getServiceContext();
  const [t, tq, locale] = await Promise.all([getTranslations("App"), getTranslations("Quotes"), getLocale()]);
  const auth = getAuth();
  const db = getDb();
  const sells = can(ctx, "quote:read");
  const [session, organization, passkeys, quotes, requests, products, webhooks] = await Promise.all([
    auth.api.getSession({ headers: requestHeaders }),
    auth.api.getFullOrganization({ headers: requestHeaders }),
    // The invitation to create a passkey is only for who has none yet: once one exists, the card goes away.
    auth.api.listPasskeys({ headers: requestHeaders }),
    sells ? quoteService.list(db, ctx) : Promise.resolve([]),
    sells ? siteRequestService.list(db, ctx) : Promise.resolve([]),
    can(ctx, "model:read") ? modelService.listProductSummaries(db, ctx) : Promise.resolve([]),
    can(ctx, "webhook:manage") ? webhookService.list(db, ctx, { deliveries: 0 }) : Promise.resolve(null),
  ]);

  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 13 ? "morning" : hour < 18 ? "afternoon" : "evening";
  const name = session?.user.name?.split(/\s+/)[0] || session?.user.email || "";
  const orgName = organization?.name ?? "";
  const month = monthOf(now);
  const monthName = (m: number) =>
    new Intl.DateTimeFormat(locale, { month: "long" }).format(new Date(Math.floor(m / 12), m % 12, 1));
  const ofMonth = quotes.filter((r) => monthOf(r.createdAt) === month);
  const currency = ofMonth[0]?.currency ?? "EUR";
  const monthTotal = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
    useGrouping: "always",
  }).format(ofMonth.reduce((n, r) => n + BigInt(r.gross), 0n) / 100n);
  const rate = acceptance(quotes, month);
  const before = acceptance(quotes, month - 1);
  const percent = (x: number) => new Intl.NumberFormat(locale, { style: "percent" }).format(x);
  const fresh = requests.filter((r) => r.status === "new");
  const published = products.filter((p) => p.published !== null).length;
  const inReview = products.filter((p) => p.draft?.status === "in_review");

  const todos: Todo[] = [
    ...inReview.map((p) => ({
      key: `review-${p.id}`,
      icon: "shield-check" as const,
      tone: "brand" as const,
      href: `/app/products/${p.id}/versions`,
      title: (
        <>
          {t("todo.review", { code: productCode(p.key) })}
          <span className="max-md:hidden"> {t("todo.reviewVersion", { version: (p.published ?? 0) + 1 })}</span>
        </>
      ),
      detail: [
        p.draft?.requestedBy ? shortName(p.draft.requestedBy) : null,
        t("todo.changes", { count: p.draft?.changes ?? 0 }),
        t("todo.tests", { passed: p.tests.passed, total: p.tests.total }),
      ]
        .filter(Boolean)
        .join(" · "),
    })),
    ...(fresh.length
      ? [
          {
            key: "requests",
            icon: "inbox" as const,
            href: "/app/requests",
            title: t("todo.requests", { count: fresh.length }),
            detail: t("todo.requestsOldest", {
              days: Math.max(
                0,
                Math.floor((now.getTime() - Math.min(...fresh.map((r) => r.createdAt.getTime()))) / DAY),
              ),
            }),
          },
        ]
      : []),
    ...(webhooks?.endpoints ?? [])
      .filter((e) => e.failing)
      .map((e) => ({
        key: `webhook-${e.id}`,
        icon: "triangle-alert" as const,
        tone: "warning" as const,
        href: "/app/settings/webhooks",
        title: t("todo.webhook", { name: e.description ?? new URL(e.url).host }),
        detail: t("todo.webhookFailing", {
          count: e.failing?.count ?? 0,
          since: (now.getTime() - (e.failing?.since.getTime() ?? 0)) / DAY < 2 ? "yesterday" : "earlier",
        }),
      })),
  ];
  const latest = quotes.slice(0, 4);
  const first = products[0];
  const steps = organization
    ? await gettingStarted(db, ctx, {
        createdAt: organization.createdAt,
        people: organization.members.length + organization.invitations.filter((i) => i.status === "pending").length,
        products: products.length,
        published: published > 0,
        toPublish: first ? `/app/products/${first.id}/versions` : "/app/products",
        quotes: quotes.length,
      })
    : null;

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <PageHeader
        className="max-md:hidden"
        title={t(`greeting.${greeting}`, { name })}
        description={t("description", {
          // The sentence ends with a full stop of its own: "Acme Inc." brings none.
          organization: orgName.replace(/\.$/, ""),
        })}
        actions={
          sells ? (
            <Button render={<Link href="/app/configure" />}>
              <Icon name="plus" />
              {t("newQuote")}
            </Button>
          ) : null
        }
      />
      {/* Not during an operator's support access: the passkey would be the person's, made by someone else. */}
      {passkeys.length === 0 &&
        !(session?.session as { impersonatedBy?: string | null } | undefined)?.impersonatedBy && (
          <Card>
            <CardHeader>
              <CardTitle>{t("passkeyTitle")}</CardTitle>
              <CardDescription>{t("passkeyDescription")}</CardDescription>
            </CardHeader>
            <CardContent>
              <AccountActions />
            </CardContent>
          </Card>
        )}
      <StatGroup aria-label={t("kpi.label")} className="max-md:grid-cols-2">
        {sells ? (
          <Card padding="figure">
            <Stat size="card">
              <StatLabel>
                <span className="max-md:hidden">{t("kpi.quotes", { month: monthName(month) })}</span>
                <span className="md:hidden">{t("kpi.quotesShort")}</span>
              </StatLabel>
              <StatValue>{ofMonth.length}</StatValue>
              <StatDescription className="max-md:hidden">{t("kpi.quotesTotal", { total: monthTotal })}</StatDescription>
            </Stat>
          </Card>
        ) : null}
        {sells ? (
          <Card padding="figure" className="max-md:hidden">
            <Stat size="card">
              <StatLabel>{t("kpi.acceptance")}</StatLabel>
              <StatValue>{rate === null ? "—" : percent(rate)}</StatValue>
              {rate !== null && before !== null ? (
                <StatDescription>
                  {t("kpi.acceptanceDelta", {
                    points: Math.round((rate - before) * 100),
                    month: monthName(month - 1),
                  })}
                </StatDescription>
              ) : null}
            </Stat>
          </Card>
        ) : null}
        {sells ? (
          <Card padding="figure">
            <Stat size="card">
              <StatLabel>
                <span className="max-md:hidden">{t("kpi.requests")}</span>
                <span className="md:hidden">{t("kpi.requestsShort")}</span>
              </StatLabel>
              <StatValue>{fresh.length}</StatValue>
              <StatDescription className="max-md:hidden">{t("kpi.requestsNew")}</StatDescription>
            </Stat>
          </Card>
        ) : null}
        <Card padding="figure" className="max-md:hidden">
          <Stat size="card">
            <StatLabel>{t("kpi.published")}</StatLabel>
            <StatValue>{t("kpi.publishedOf", { published, total: products.length })}</StatValue>
            <StatDescription>{t("kpi.inReview", { count: inReview.length })}</StatDescription>
          </Stat>
        </Card>
      </StatGroup>
      <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-5 max-md:grid-cols-1">
        <Card size="board">
          <CardHeader>
            <CardTitle>{t("todo.title")}</CardTitle>
          </CardHeader>
          <CardContent>
            {todos.length ? (
              <ItemGroup>
                {todos.map((x) => (
                  <Item key={x.key} size="task" render={<Link href={x.href} />}>
                    <ItemMedia className="max-md:hidden">
                      <Icon name={x.icon} tone={x.tone} />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{x.title}</ItemTitle>
                      <ItemDescription className="max-md:hidden">{x.detail}</ItemDescription>
                    </ItemContent>
                    <ItemActions className="max-md:hidden">
                      <Icon name="chevron-right" />
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
            ) : (
              <p className="m-0 text-label text-muted-foreground">{t("todo.none")}</p>
            )}
          </CardContent>
        </Card>
        {sells ? (
          <Card size="board" className="max-md:hidden">
            <CardHeader gap="none">
              <CardTitle>{t("latest.title")}</CardTitle>
              <CardAction>
                <Link href="/app/quotes">{t("latest.all")}</Link>
              </CardAction>
            </CardHeader>
            <CardContent>
              {latest.length ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("latest.code")}</TableHead>
                      <TableHead>{t("latest.customer")}</TableHead>
                      <TableHead>{t("latest.product")}</TableHead>
                      <TableHead numeric>{t("latest.gross")}</TableHead>
                      <TableHead>{t("latest.status")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {latest.map((r) => (
                      <TableRow key={r.id} linked>
                        <TableCell mono>
                          <Link href={`/app/quotes/${r.id}`} className="text-foreground hover:underline">
                            {r.code}
                          </Link>
                        </TableCell>
                        <TableCell>{r.title}</TableCell>
                        <TableCell>{productCode(r.productKey)}</TableCell>
                        <TableCell numeric mono>
                          {formatMinor(r.gross, r.currency, locale)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={badge[r.status]}>{tq(`state.${r.status}`)}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="m-0 text-label text-muted-foreground">{t("latest.none")}</p>
              )}
            </CardContent>
          </Card>
        ) : null}
      </div>
      {steps ? <GettingStarted steps={steps} /> : null}
    </main>
  );
}
