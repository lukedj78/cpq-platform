import { type TenantFilter, type TenantRow, tenantService } from "@cpq-platform/services";
import { Avatar, AvatarFallback } from "@cpq-platform/ui/components/avatar";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Stat, StatDescription, StatLabel, StatValue } from "@cpq-platform/ui/components/stat";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { initials } from "@/lib/initials";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";
import { ago } from "@/lib/time";
import { TenantStatus } from "./_components/tenant-status";
import { TenantsToolbar } from "./_components/tenants-toolbar";

const views: TenantFilter[] = ["all", "trial", "suspended"];

/** Board P1: every organization on the platform, with plan, pack, status, members, published products, last activity. */
export default async function PlatformTenantsPage({ searchParams }: PageProps<"/[locale]/platform/tenants">) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const view = (views as string[]).includes(one(params.view)) ? (one(params.view) as TenantFilter) : "all";
  const query = one(params.q).trim();

  const ctx = await getPlatformContext();
  const [t, locale] = await Promise.all([getTranslations("PlatformTenants"), getLocale()]);
  const now = new Date();
  const { rows, counts } = await tenantService.list(getDb(), ctx, { query, filter: view, now });
  const plan = (p: TenantRow["plan"]) => t(`plans.${p}`);
  const packs = (r: TenantRow) => (r.packs.length ? r.packs.map((p) => p.name).join(", ") : t("noPack"));
  const newTenant = (
    <Button render={<Link href="/platform/tenants/new" />}>
      <Icon name="plus" />
      {t("new")}
    </Button>
  );

  if (counts.all === 0)
    return (
      <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
        <PageHeader className="max-md:hidden" title={t("title")} description={t("descriptionShort")} />
        <Card>
          <Empty>
            <EmptyMedia variant="icon">
              <Icon name="landmark" />
            </EmptyMedia>
            <EmptyHeader>
              <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>{newTenant}</EmptyContent>
          </Empty>
        </Card>
      </main>
    );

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
            {newTenant}
          </>
        }
      />
      <div className="grid grid-cols-4 gap-4 max-md:hidden">
        {(
          [
            [
              "active",
              counts.active + counts.trial,
              counts.trial ? t("stats.activeDetail", { count: counts.trial }) : "",
            ],
            ["users", counts.users, ""],
            ["products", counts.products, ""],
            ["ai", "—", t("stats.aiDetail")],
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
      <TenantsToolbar
        counts={{ all: counts.all, trial: counts.trial, suspended: counts.suspended }}
        filter={view}
        query={query}
      />
      {rows.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("noneTitle")}</EmptyTitle>
            <EmptyDescription>{t("noneDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <ul className="flex flex-col gap-3.5 md:hidden">
            {rows.map((r) => (
              <li key={r.id}>
                <Card padding="row" render={<Link href={`/platform/tenants/${r.id}`} />}>
                  <span className="flex items-center gap-2.5">
                    <Avatar size="brand" tone="person" aria-hidden="true">
                      <AvatarFallback>{initials(r.name)}</AvatarFallback>
                    </Avatar>
                    <span className="grid min-w-0 flex-1 leading-tight">
                      <span className="truncate font-label">{r.name}</span>
                      <small className="truncate text-caption text-muted-foreground">{plan(r.plan)}</small>
                    </span>
                    <TenantStatus tenant={r} now={now} />
                  </span>
                </Card>
              </li>
            ))}
          </ul>
          <div className="max-md:hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("columns.tenant")}</TableHead>
                  <TableHead>{t("columns.plan")}</TableHead>
                  <TableHead>{t("columns.pack")}</TableHead>
                  <TableHead>{t("columns.status")}</TableHead>
                  <TableHead numeric>{t("columns.members")}</TableHead>
                  <TableHead numeric>{t("columns.products")}</TableHead>
                  <TableHead>{t("columns.lastActivity")}</TableHead>
                  <TableHead numeric>{t("columns.ai")}</TableHead>
                  <TableHead>
                    <span className="sr-only">{t("columns.actions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id} linked>
                    <TableCell>
                      <span className="flex items-center gap-2.5">
                        <Avatar size="brand" tone="person" aria-hidden="true">
                          <AvatarFallback>{initials(r.name)}</AvatarFallback>
                        </Avatar>
                        <Link href={`/platform/tenants/${r.id}`} className="font-label text-foreground hover:underline">
                          {r.name}
                        </Link>
                      </span>
                    </TableCell>
                    <TableCell>{plan(r.plan)}</TableCell>
                    <TableCell>
                      <Badge variant="neutral">{packs(r)}</Badge>
                    </TableCell>
                    <TableCell>
                      <TenantStatus tenant={r} now={now} />
                    </TableCell>
                    <TableCell numeric mono>
                      {r.members}
                    </TableCell>
                    <TableCell numeric mono>
                      {r.products}
                    </TableCell>
                    <TableCell>{r.lastActivityAt ? ago(r.lastActivityAt, locale) : t("never")}</TableCell>
                    <TableCell numeric mono>
                      —
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t("open", { name: r.name })}
                        render={<Link href={`/platform/tenants/${r.id}`} />}
                      >
                        <Icon name="chevron-right" />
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
