import { type AuditRow, auditService, can } from "@cpq-platform/services";
import { Avatar, AvatarFallback } from "@cpq-platform/ui/components/avatar";
import { Badge } from "@cpq-platform/ui/components/badge";
import { buttonClass } from "@cpq-platform/ui/components/button-variants";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "@cpq-platform/ui/components/item";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { NoAccess } from "@/components/app/no-access";
import { Link } from "@/i18n/navigation";
import {
  type AuditChannelKey,
  auditChange,
  auditFilter,
  auditShortSubject,
  auditSource,
  auditSubject,
  auditWhat,
} from "@/lib/audit-text";
import { getAuth } from "@/lib/server/auth";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { AuditEvent } from "./_components/audit-event";
import { AuditFilters } from "./_components/audit-filters";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

/** Boards C7 (activity register, empty state E) and C29 (event detail, `?event=`). */
export default async function AuditPage({ searchParams }: PageProps<"/[locale]/app/settings/audit">) {
  const ctx = await getServiceContext();
  if (!can(ctx, "audit:read")) return <NoAccess role={ctx.role} needed="admin" support={ctx.readOnly ?? false} />;
  const params = await searchParams;
  const filter = auditFilter(params);
  const [t, tm, locale] = await Promise.all([getTranslations("Audit"), getTranslations("Members"), getLocale()]);
  const db = getDb();
  const requestHeaders = await headers();
  const [{ rows }, org] = await Promise.all([
    auditService.list(db, ctx, { ...filter, days: filter.days || undefined, limit: 100 }),
    getAuth().api.getFullOrganization({ headers: requestHeaders }),
  ]);
  const people = new Map((org?.members ?? []).map((m) => [m.userId, m.user.name || m.user.email]));
  const roleLabel = (r: string) => (["owner", "admin", "modeler", "sales"].includes(r) ? tm(`roles.${r}`) : r);
  const tt = t as unknown as (key: string, values?: Record<string, string | number>) => string;
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const short = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" });
  const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  const today = new Date().toDateString();
  const when = (d: Date, f: Intl.DateTimeFormat) =>
    d.toDateString() === today ? f.format(d) : `${day.format(d)} ${f.format(d)}`;

  /** Who acted: eve for eve's changes, the key or client for API and MCP, the member's name otherwise. */
  const who = (r: AuditRow) =>
    r.channel === "eve"
      ? { name: "eve", avatar: "e", mono: false }
      : r.channel === "api" || r.channel === "mcp"
        ? { name: r.actorId, avatar: null, mono: true }
        : r.channel === "platform"
          ? { name: t("platformStaff"), avatar: null, mono: false }
          : {
              name: people.get(r.actorId) ?? t("formerMember"),
              avatar: initials(people.get(r.actorId) ?? "?"),
              mono: false,
            };
  const origin = (r: AuditRow) => t(`origins.${r.channel as AuditChannelKey}`);
  const href = (event?: string) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (typeof v === "string" && k !== "event") q.set(k, v);
    if (event) q.set("event", event);
    const s = q.toString();
    return s ? `/app/settings/audit?${s}` : "/app/settings/audit";
  };
  const exportHref = (() => {
    const q = new URLSearchParams();
    if (filter.actorId) q.set("who", filter.actorId);
    if (filter.channel) q.set("origin", filter.channel);
    q.set("days", String(filter.days));
    return `/${locale}/app/settings/audit/export.csv?${q.toString()}`;
  })();

  const opened =
    typeof params.event === "string" ? await auditService.get(db, ctx, params.event).catch(() => null) : null;
  const filtered = Boolean(filter.actorId || filter.channel || filter.days !== 7);

  return (
    <>
      <FramePage crumb={t("title")} title={t("title")} back="/app" />
      <div className="flex flex-col gap-5 max-md:gap-3.5">
        <PageHeader
          className="max-md:hidden"
          as="h2"
          size="section"
          title={t("title")}
          description={t("description")}
          actions={
            <a className={buttonClass({ variant: "outline" })} href={exportHref} download>
              <Icon name="download" />
              {t("export")}
            </a>
          }
        />
        <AuditFilters
          people={[...people].map(([id, name]) => ({ id, name }))}
          who={filter.actorId ?? ""}
          origin={filter.channel ?? ""}
          days={filter.days}
        />
        {rows.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
            </EmptyHeader>
            {filtered ? (
              <EmptyContent>
                <Link className={buttonClass({ variant: "outline" })} href="/app/settings/audit">
                  {t("clearFilters")}
                </Link>
              </EmptyContent>
            ) : null}
          </Empty>
        ) : (
          <>
            <div className="max-md:hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("time")}</TableHead>
                    <TableHead>{t("who")}</TableHead>
                    <TableHead>{t("colWhat")}</TableHead>
                    <TableHead>{t("colSubject")}</TableHead>
                    <TableHead>{t("origin")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => {
                    const w = who(r);
                    return (
                      <TableRow key={r.id}>
                        <TableCell mono>{when(r.at, time)}</TableCell>
                        <TableCell mono={w.mono}>
                          {w.avatar ? (
                            <span className="flex items-center gap-2.5">
                              <Avatar size="brand" tone="person" aria-hidden="true">
                                <AvatarFallback>{w.avatar}</AvatarFallback>
                              </Avatar>
                              <span className="font-label">{w.name}</span>
                            </span>
                          ) : (
                            w.name
                          )}
                        </TableCell>
                        <TableCell>
                          <Link href={href(r.id)} className="text-foreground hover:underline" scroll={false}>
                            {auditWhat(r, tt, roleLabel)}
                          </Link>
                        </TableCell>
                        <TableCell>{auditSubject(r, tt)}</TableCell>
                        <TableCell>
                          <Badge variant={r.channel === "eve" ? "ai" : "neutral"}>{origin(r)}</Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            <ul className="flex flex-col gap-3.5 md:hidden">
              {rows.map((r) => (
                <li key={r.id}>
                  <Item
                    variant="card"
                    size="entry"
                    className="w-full"
                    render={<Link href={href(r.id)} scroll={false} />}
                  >
                    <ItemContent>
                      <ItemTitle>{`${who(r).name} ${auditWhat(r, tt, roleLabel, true)}`}</ItemTitle>
                      <ItemDescription size="detail">
                        {[when(r.at, short), auditShortSubject(r, tt)].filter(Boolean).join(" · ")}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Badge variant={r.channel === "eve" ? "ai" : "neutral"}>{origin(r)}</Badge>
                    </ItemActions>
                  </Item>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {opened ? (
        <AuditEvent
          closeHref={href()}
          rows={[
            [t("when"), `${day.format(opened.at)} ${opened.at.getFullYear()} · ${time.format(opened.at)}`, true],
            [t("who"), [who(opened).name, auditSource(opened).device].filter(Boolean).join(" · "), who(opened).mono],
            [
              t("origin_detail"),
              [origin(opened), auditSource(opened).ip && `IP ${auditSource(opened).ip}`].filter(Boolean).join(" · "),
              false,
            ],
            [t("action"), opened.action, true],
            [
              t("object"),
              // The sheet names the proposal too (board C29); the list leaves it to the phrase.
              [auditSubject(opened, tt) || opened.subjectLabel || "—", opened.details.proposal]
                .filter((v) => typeof v === "string" && v)
                .join(" · "),
              false,
            ],
          ]}
          change={auditChange(opened)}
        />
      ) : null}
    </>
  );
}
