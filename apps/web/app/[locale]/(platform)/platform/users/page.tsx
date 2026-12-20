import { schema } from "@cpq-platform/db";
import { type PlatformUserFilter, type PlatformUserRow, platformUserService } from "@cpq-platform/services";
import { Avatar, AvatarFallback } from "@cpq-platform/ui/components/avatar";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Stat, StatDescription, StatLabel, StatValue } from "@cpq-platform/ui/components/stat";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { asc } from "drizzle-orm";
import { getLocale, getTranslations } from "next-intl/server";
import { initials } from "@/lib/initials";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";
import { ago } from "@/lib/time";
import { UsersToolbar } from "./_components/users-toolbar";

type T = Awaited<ReturnType<typeof getTranslations<"PlatformUsers">>>;
type R = Awaited<ReturnType<typeof getTranslations<"PlatformRoles">>>;

function Tenants({ u, t }: { u: PlatformUserRow; t: T }) {
  const [first, ...rest] = u.tenants;
  if (!first) return <span className="text-muted-foreground">—</span>;
  return <>{rest.length ? t("moreTenants", { name: first.name, count: rest.length }) : first.name}</>;
}

function Role({ u, r }: { u: PlatformUserRow; r: R }) {
  return u.platformRole ? (
    <Badge variant="info">{r(u.platformRole)}</Badge>
  ) : (
    <span className="text-muted-foreground">—</span>
  );
}

function Status({ u, t }: { u: PlatformUserRow; t: T }) {
  return u.banned ? (
    <Badge variant="destructive">{t("status.banned")}</Badge>
  ) : (
    <Badge variant="success">{t("status.active")}</Badge>
  );
}

const views: PlatformUserFilter[] = ["all", "operators", "banned"];

/** Wireframe P16: every user of every tenant, with their platform role, status, sign-in method and last activity. */
export default async function PlatformUsersPage({ searchParams }: PageProps<"/[locale]/platform/users">) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const view = (views as string[]).includes(one(params.view)) ? (one(params.view) as PlatformUserFilter) : "all";
  const query = one(params.q).trim();
  const tenant = one(params.tenant);

  const ctx = await getPlatformContext();
  const db = getDb();
  const [t, r, locale] = await Promise.all([
    getTranslations("PlatformUsers"),
    getTranslations("PlatformRoles"),
    getLocale(),
  ]);
  const [counts, rows, tenants] = await Promise.all([
    platformUserService.counts(db, ctx),
    platformUserService.list(db, ctx, { query, filter: view, organizationId: tenant || undefined }),
    db
      .select({ id: schema.organization.id, name: schema.organization.name })
      .from(schema.organization)
      .orderBy(asc(schema.organization.name)),
  ]);
  const access = (u: PlatformUserRow) => (u.passkeys ? t("access.passkey", { count: u.passkeys }) : t("access.code"));

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <PageHeader
        className="max-md:hidden"
        title={t("title")}
        description={t("description")}
        actions={
          <Button variant="outline" aria-disabled title={t("soon")}>
            <Icon name="download" />
            {t("export")}
          </Button>
        }
      />
      <div className="grid grid-cols-4 gap-4 max-md:hidden">
        {(
          [
            ["users", counts.users, t("stats.usersDetail", { count: counts.tenants })],
            ["operators", counts.operators, t("stats.operatorsDetail")],
            ["sessions", counts.activeSessions, ""],
            ["banned", counts.banned, ""],
          ] as const
        ).map(([key, value, detail]) => (
          <Card key={key} padding="figure">
            <Stat size="card">
              <StatLabel>{t(`stats.${key}`)}</StatLabel>
              <StatValue>{value}</StatValue>
              {detail ? <StatDescription>{detail}</StatDescription> : null}
            </Stat>
          </Card>
        ))}
      </div>
      <UsersToolbar
        counts={{ all: counts.users, operators: counts.operators, banned: counts.banned }}
        filter={view}
        query={query}
        tenant={tenant}
        tenants={tenants}
      />
      {rows.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("emptyTitle", { query })}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <ul className="flex flex-col gap-3.5 md:hidden">
            {rows.map((u) => (
              <li key={u.id}>
                <Card padding="row">
                  <span className="flex items-center gap-2.5">
                    <span className="grid min-w-0 flex-1">
                      <span className="truncate font-label">{u.name || u.email}</span>
                      <small className="truncate text-caption text-muted-foreground">{u.email}</small>
                    </span>
                    <Status u={u} t={t} />
                  </span>
                </Card>
              </li>
            ))}
          </ul>
          <div className="max-md:hidden">
            <Table>
              <TableHeader>
                {/* The board's columns, which its widest entries set (a suspended tenant's status among them). */}
                <TableRow>
                  <TableHead className="w-[229px]">{t("columns.user")}</TableHead>
                  <TableHead className="w-[194px]">{t("columns.tenant")}</TableHead>
                  <TableHead className="w-[175px]">{t("columns.platformRole")}</TableHead>
                  <TableHead className="w-[156px]">{t("columns.status")}</TableHead>
                  <TableHead className="w-[122px]">{t("columns.access")}</TableHead>
                  <TableHead className="w-[150px]">{t("columns.lastSeen")}</TableHead>
                  <TableHead>
                    <span className="sr-only">{t("columns.actions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell>
                      <span className="flex items-center gap-2.5">
                        <Avatar size="brand" tone="person" aria-hidden="true">
                          <AvatarFallback>{initials(u.name || u.email)}</AvatarFallback>
                        </Avatar>
                        <span className="grid leading-tight">
                          <span className="font-label">{u.name || u.email}</span>
                          <small className="text-caption text-muted-foreground">{u.email}</small>
                        </span>
                      </span>
                    </TableCell>
                    <TableCell>
                      <Tenants u={u} t={t} />
                    </TableCell>
                    <TableCell>
                      <Role u={u} r={r} />
                    </TableCell>
                    <TableCell>
                      <Status u={u} t={t} />
                    </TableCell>
                    <TableCell>{access(u)}</TableCell>
                    <TableCell>{u.lastSeenAt ? ago(u.lastSeenAt, locale) : t("never")}</TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-disabled
                        title={t("soon")}
                        aria-label={t("moreActions", { name: u.name || u.email })}
                      >
                        <Icon name="more-horizontal" />
                      </Button>
                    </TableCell>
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
