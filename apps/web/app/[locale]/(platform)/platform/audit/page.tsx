import { platformCan } from "@cpq-platform/auth/permissions";
import { type PlatformAuditRow, platformAuditService, ticketOf } from "@cpq-platform/services";
import { buttonClass } from "@cpq-platform/ui/components/button-variants";
import { Card } from "@cpq-platform/ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";

/** Board P8: every action of every operator, newest first. Append-only: nobody can change it, from here or elsewhere. */
export default async function PlatformAuditPage({ searchParams }: PageProps<"/[locale]/platform/audit">) {
  const { before } = await searchParams;
  const ctx = await getPlatformContext();
  const [t, roles, format, locale] = await Promise.all([
    getTranslations("PlatformAudit"),
    getTranslations("PlatformRoles"),
    getFormatter(),
    getLocale(),
  ]);
  const cursor = typeof before === "string" ? before : undefined;
  const { rows, next } = await platformAuditService.list(getDb(), ctx, { before: cursor });

  const today = new Date().toDateString();
  const when = (d: Date) =>
    format.dateTime(d, {
      ...(d.toDateString() === today ? {} : { day: "numeric", month: "short" }),
      hour: "2-digit",
      minute: "2-digit",
    });
  const role = (v: unknown) => (typeof v === "string" && roles.has(v) ? roles(v) : t("noRole"));
  /** What the action was about, in a few words. */
  const detail = (r: PlatformAuditRow): string => {
    const d = r.details;
    if (r.reason) {
      const ticket = ticketOf(r.reason);
      return ticket ? t("ticket", { number: ticket }) : r.reason;
    }
    switch (r.action) {
      case "capability.update":
        return t(d.enabled ? "on" : "off", { name: String(d.capability) });
      case "tenant.create":
        return t(d.trial ? "trial" : "plan", { plan: String(d.plan) });
      case "user.role":
        return t("role", { name: r.targetName ?? "—", role: role(d.to) });
      case "operator.invite":
        return t("role", { name: r.targetName ?? "—", role: role(d.role) });
      case "settings.update":
        return String(d.section ?? "");
      case "pack.publish":
      case "pack.withdraw":
        return `${d.packId} v${d.version}`;
      case "pack.access":
        return String(d.packId ?? "");
      default:
        return r.targetName ?? "";
    }
  };
  const tenant = (r: PlatformAuditRow) =>
    r.organizationId && r.organizationName ? (
      <Link href={`/platform/tenants/${r.organizationId}`} className="text-foreground hover:underline">
        {r.organizationName}
      </Link>
    ) : (
      "—"
    );

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <PageHeader
        className="max-md:hidden"
        title={t("title")}
        description={t("description")}
        actions={
          rows.length && platformCan(ctx.role, { platformAudit: ["export"] }) ? (
            <a href={`/${locale}/platform/audit/export.csv`} download className={buttonClass({ variant: "outline" })}>
              <Icon name="download" />
              {t("export")}
            </a>
          ) : null
        }
      />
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
                <Card padding="row">
                  <span className="grid min-w-0">
                    <span className="truncate font-label">{r.action}</span>
                    <small className="truncate text-caption text-muted-foreground">
                      {[when(r.at), r.actorName ?? "—", r.organizationName ?? "—"].join(" · ")}
                    </small>
                  </span>
                </Card>
              </li>
            ))}
          </ul>
          <div className="max-md:hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("columns.at")}</TableHead>
                  <TableHead>{t("columns.operator")}</TableHead>
                  <TableHead>{t("columns.action")}</TableHead>
                  <TableHead>{t("columns.tenant")}</TableHead>
                  <TableHead>{t("columns.detail")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell mono>{when(r.at)}</TableCell>
                    <TableCell>{r.actorName ?? "—"}</TableCell>
                    <TableCell mono>{r.action}</TableCell>
                    <TableCell>{tenant(r)}</TableCell>
                    <TableCell>{detail(r)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {next ? (
            <Link
              href={`/platform/audit?before=${encodeURIComponent(next)}`}
              className={buttonClass({ variant: "outline" })}
            >
              {t("older")}
            </Link>
          ) : null}
        </>
      )}
    </main>
  );
}
