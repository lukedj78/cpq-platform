import {
  type SiteRequestRow,
  type SiteRequestStatus,
  type SiteRequestView,
  siteRequestService,
} from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Item, ItemContent, ItemGroup, ItemTitle } from "@cpq-platform/ui/components/item";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Plan, type PlanPost } from "@cpq-platform/ui/components/plan";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatMinor } from "@/lib/model/money";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { RequestActions, RequestViews } from "./_components/request-controls";

type T = Awaited<ReturnType<typeof getTranslations<"SiteRequests">>>;
const VIEWS: SiteRequestStatus[] = ["new", "handled", "archived"];

/** "oggi 10:42", "ieri 18:10", then the day: when a request came in, as the board's list says it. */
function arrived(date: Date, locale: string, t: T, now = new Date()) {
  const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { dateStyle: "short" }).format(d);
  const days = Math.round((Date.parse(day(now)) - Date.parse(day(date))) / 86_400_000);
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(date);
  if (days <= 0) return t("today", { time });
  if (days === 1) return t("yesterday", { time });
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(date).replace(".", "");
}

/** "Pergola PB-300 · 5.000 × 4.000": the product, and the size its drawing gives when it has one. */
function what(r: SiteRequestRow, locale: string) {
  if (!r.size) return r.productName;
  const n = new Intl.NumberFormat(locale, { useGrouping: "always" });
  return `${r.productName} · ${n.format(r.size.width)} × ${n.format(r.size.height ?? r.size.depth)}`;
}

/** The request's drawing, as G2 draws the configuration's (frame, posts, members). */
function Drawing({ r, label, caption }: { r: SiteRequestView; label: string; caption: string }) {
  const v = r.visual;
  if (!v || !r.size) return null;
  const n = new Intl.NumberFormat("it-IT", { useGrouping: "always" });
  const posts: PlanPost[] = v.parts
    .filter((p) => p.part === "post" && typeof p.params.x === "number" && typeof p.params.y === "number")
    .map((p) => ({
      x: p.params.x as number,
      y: p.params.y as number,
      accent: p.params.accent === true,
      label: typeof p.params.label === "string" ? p.params.label : undefined,
    }));
  const member = v.parts.find((p) => p.part === "member");
  const size = member?.params.size;
  return (
    <Card padding="drawing" className="flex-none overflow-hidden max-md:hidden">
      <Plan
        size="wide"
        className="mb-1.5"
        label={label}
        width={r.size.width}
        depth={r.size.depth}
        posts={posts}
        members={member?.count ?? 0}
        widthLabel={`${n.format(r.size.width)} ${v.units}`}
        depthLabel={`${n.format(r.size.depth)} ${v.units}`}
        caption={caption}
        note={
          member && typeof member.params.label === "string"
            ? `${member.params.label} ${member.count ?? 1}${typeof size === "number" ? ` × ${size} ${v.units}` : ""}`
            : undefined
        }
      />
    </Card>
  );
}

function Detail({ r, t, locale }: { r: SiteRequestView; t: T; locale: string }) {
  const valid = r.engine.status === "valid" || r.engine.status === "validWithWarnings";
  return (
    <section
      aria-labelledby="request-name"
      className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-5 max-md:p-0"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="request-name" className="m-0 flex-1 text-step font-medium">
          {r.name}
        </h2>
        <Badge variant={r.status === "new" ? "solid" : "neutral"}>{t(`status.${r.status}`)}</Badge>
        <span className="flex flex-wrap gap-2 max-md:hidden">
          <RequestActions id={r.id} status={r.status} />
        </span>
      </div>
      <div className="grid grid-cols-2 gap-5 max-md:grid-cols-1">
        <Card size="board">
          <CardHeader>
            <CardTitle>{t("contact")}</CardTitle>
          </CardHeader>
          <CardContent>
            <DescriptionList>
              <DescriptionItem term={t("email")} mono={false}>
                {r.email}
              </DescriptionItem>
              {r.phone ? <DescriptionItem term={t("phone")}>{r.phone}</DescriptionItem> : null}
              {r.postcode ? <DescriptionItem term={t("postcode")}>{r.postcode}</DescriptionItem> : null}
              {r.message ? (
                <DescriptionItem term={t("message")} mono={false}>
                  {r.message}
                </DescriptionItem>
              ) : null}
            </DescriptionList>
          </CardContent>
        </Card>
        <Card size="board">
          <CardHeader>
            <CardTitle>{t("configuration")}</CardTitle>
          </CardHeader>
          <CardContent gap="board" className="flex flex-col">
            <DescriptionList>
              <DescriptionItem term={t("code")}>
                <Link href={`/app/configurations/${r.configurationId}`} className="text-foreground hover:underline">
                  {r.code}
                </Link>
              </DescriptionItem>
              <DescriptionItem term={t("product")} mono={false}>
                {t("productVersion", { product: r.productName, version: r.versionNumber })}
              </DescriptionItem>
              <DescriptionItem term={t("listPrice")}>
                {r.net && r.currency ? formatMinor(r.net, r.currency, locale) : "—"}
              </DescriptionItem>
            </DescriptionList>
            <p className="m-0 flex">
              <Badge
                size="code"
                variant={valid ? "success" : r.engine.status === "invalid" ? "destructive" : "warning"}
              >
                {valid ? <Icon name="check" /> : null}
                {t("engine", { version: r.versionNumber, hash: r.versionSha.slice(0, 7), ms: r.engine.ms })}
              </Badge>
            </p>
          </CardContent>
        </Card>
      </div>
      <Drawing
        r={r}
        label={t("drawing", { product: r.productName })}
        caption={[t("plan"), productCode(r.productKey), r.code].join(" · ")}
      />
      <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex flex-wrap gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
        <RequestActions id={r.id} status={r.status} size="bar" />
      </div>
    </section>
  );
}

/** Wireframe G8: what end customers sent from the widget, the newest first; one open beside the list. */
export default async function SiteRequestsPage({ searchParams }: PageProps<"/[locale]/app/requests">) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const view = (VIEWS as string[]).includes(one(params.view)) ? (one(params.view) as SiteRequestStatus) : "new";
  const ctx = await getServiceContext();
  const [t, locale] = await Promise.all([getTranslations("SiteRequests"), getLocale()]);
  const db = getDb();
  const all = await found(siteRequestService.list(db, ctx));
  const rows = all.filter((r) => r.status === view);
  const asked = one(params.id);
  // On a phone the list comes alone, and a request opens on its own; beside the list the first one is open.
  const openId = asked && all.some((r) => r.id === asked) ? asked : rows[0]?.id;
  const open = openId
    ? await found(siteRequestService.get(db, ctx, openId, new Date().toISOString().slice(0, 10)))
    : null;
  const count = (s: SiteRequestStatus) => all.filter((r) => r.status === s).length;
  const href = (id: string) => (view === "new" ? `/app/requests?id=${id}` : `/app/requests?view=${view}&id=${id}`);

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <PageHeader className="max-md:hidden" title={t("title")} description={t("description")} />
      {all.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          {/* The list and the open request share the page's height (board G8), each scrolling on its own. */}
          <Card padding="none" gap="none" className="min-h-120 flex-1 basis-0 flex-row overflow-hidden max-md:hidden">
            <div className="flex w-80.25 flex-none flex-col overflow-y-auto border-e border-border-muted">
              <div className="p-2.5">
                <RequestViews
                  view={view}
                  labels={{
                    new: t("view.new", { count: count("new") }),
                    handled: t("view.handled"),
                    archived: t("view.archived"),
                  }}
                />
              </div>
              {rows.length === 0 ? (
                <p className="m-0 px-4 py-3 text-label text-muted-foreground">{t("noRows")}</p>
              ) : (
                <ItemGroup>
                  {rows.map((r) => (
                    <RequestItem key={r.id} r={r} href={href(r.id)} current={r.id === open?.id} t={t} locale={locale} />
                  ))}
                </ItemGroup>
              )}
            </div>
            {open && rows.some((r) => r.id === open.id) ? <Detail r={open} t={t} locale={locale} /> : null}
          </Card>
          <div className="md:hidden">
            {asked && open ? (
              <Detail r={open} t={t} locale={locale} />
            ) : (
              <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
                {rows.map((r) => (
                  <li key={r.id}>
                    <Card padding="item" gap="none" render={<Link href={href(r.id)} />}>
                      <span className="flex items-start justify-between gap-2 leading-5">
                        <span className="font-label text-body">{r.name}</span>
                        <span className="text-caption text-muted-foreground">{arrived(r.createdAt, locale, t)}</span>
                      </span>
                      <span className="mt-1 text-label leading-5.5">{what(r, locale)}</span>
                      <code className="mt-0.5 font-mono text-mono-label leading-4.25 text-muted-foreground">
                        {r.code}
                      </code>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </main>
  );
}

function RequestItem({
  r,
  href,
  current,
  t,
  locale,
}: {
  r: SiteRequestRow;
  href: string;
  current: boolean;
  t: T;
  locale: string;
}) {
  return (
    <Item size="request" aria-current={current ? "page" : undefined} render={<Link href={href} />}>
      <ItemContent>
        <span className="flex items-start justify-between gap-2">
          <ItemTitle>{r.name}</ItemTitle>
          <span className="text-caption text-muted-foreground">{arrived(r.createdAt, locale, t)}</span>
        </span>
        <span className="text-label leading-5">{what(r, locale)}</span>
        <code className="font-mono text-mono-label leading-4.5 text-muted-foreground">{r.code}</code>
      </ItemContent>
    </Item>
  );
}
