import { platformSupportService, type SupportAccessRow } from "@cpq-platform/services";
import { Avatar, AvatarFallback } from "@cpq-platform/ui/components/avatar";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Card } from "@cpq-platform/ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { getFormatter, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { initials } from "@/lib/initials";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";

/** Board P4: every support access an operator opened into a tenant, with reason, duration and permissions. */
export default async function PlatformSupportPage() {
  const ctx = await getPlatformContext();
  const [t, format] = await Promise.all([getTranslations("PlatformSupport"), getFormatter()]);
  const rows = await platformSupportService.list(getDb(), ctx);
  const when = (d: Date) => format.dateTime(d, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const tenant = (r: SupportAccessRow) =>
    r.organizationId && r.organizationName ? (
      <Link href={`/platform/tenants/${r.organizationId}`} className="text-foreground hover:underline">
        {r.organizationName}
      </Link>
    ) : (
      <span className="text-muted-foreground">—</span>
    );
  const mode = (r: SupportAccessRow) => (r.mode ? <Badge variant="neutral">{t(`mode.${r.mode}`)}</Badge> : null);

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <PageHeader className="max-md:hidden" title={t("title")} description={t("description")} />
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
                  <span className="flex items-center gap-2.5">
                    <span className="grid min-w-0 flex-1 leading-tight">
                      <span className="truncate font-label">{r.organizationName ?? "—"}</span>
                      <small className="truncate text-caption text-muted-foreground">{r.reason}</small>
                    </span>
                    {mode(r)}
                  </span>
                </Card>
              </li>
            ))}
          </ul>
          <div className="max-md:hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("columns.when")}</TableHead>
                  <TableHead>{t("columns.operator")}</TableHead>
                  <TableHead>{t("columns.tenant")}</TableHead>
                  <TableHead>{t("columns.reason")}</TableHead>
                  <TableHead>{t("columns.duration")}</TableHead>
                  <TableHead>{t("columns.mode")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell mono>{when(r.at)}</TableCell>
                    <TableCell>
                      <span className="flex items-center gap-2.5">
                        <Avatar size="brand" tone="person" aria-hidden="true">
                          <AvatarFallback>{initials(r.operatorName ?? "?")}</AvatarFallback>
                        </Avatar>
                        <span className="font-label">{r.operatorName ?? "—"}</span>
                      </span>
                    </TableCell>
                    <TableCell>{tenant(r)}</TableCell>
                    <TableCell>{r.reason}</TableCell>
                    <TableCell mono>{r.minutes ? t("minutes", { count: r.minutes }) : "—"}</TableCell>
                    <TableCell>{mode(r)}</TableCell>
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
