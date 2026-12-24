import { platformCan } from "@cpq-platform/auth/permissions";
import { platformUserService } from "@cpq-platform/services";
import { Avatar, AvatarFallback } from "@cpq-platform/ui/components/avatar";
import { Card } from "@cpq-platform/ui/components/card";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { initials } from "@/lib/initials";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";
import { ago } from "@/lib/time";
import { InviteOperator } from "./_components/invite-operator";

/** Board P10: who can enter the console, with which role, how they sign in and when they last did. */
export default async function PlatformOperatorsPage() {
  const ctx = await getPlatformContext();
  const [t, users, roles, locale] = await Promise.all([
    getTranslations("PlatformOperators"),
    getTranslations("PlatformUsers"),
    getTranslations("PlatformRoles"),
    getLocale(),
  ]);
  const rows = (await platformUserService.list(getDb(), ctx, { filter: "operators" })).flatMap((u) =>
    u.platformRole ? [{ ...u, name: u.name || u.email, role: roles(u.platformRole) }] : [],
  );
  const seen = (u: (typeof rows)[number]) =>
    u.id === ctx.userId ? t("now") : u.lastSeenAt ? ago(u.lastSeenAt, locale) : users("never");

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <PageHeader
        className="max-md:hidden"
        title={t("title")}
        description={t("description")}
        actions={platformCan(ctx.role, { operator: ["manage"] }) ? <InviteOperator /> : null}
      />
      <ul className="flex flex-col gap-3.5 md:hidden">
        {rows.map((u) => (
          <li key={u.id}>
            <Card padding="row" render={<Link href={`/platform/users/${u.id}`} />}>
              <span className="grid min-w-0">
                <span className="truncate font-label">{u.name}</span>
                <small className="truncate text-caption text-muted-foreground">{u.role}</small>
              </span>
            </Card>
          </li>
        ))}
      </ul>
      <div className="max-md:hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("columns.operator")}</TableHead>
              <TableHead>{t("columns.role")}</TableHead>
              <TableHead>{t("columns.access")}</TableHead>
              <TableHead>{t("columns.lastSeen")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((u) => (
              <TableRow key={u.id} linked>
                <TableCell>
                  <span className="flex items-center gap-2.5">
                    <Avatar size="brand" tone="person" aria-hidden="true">
                      <AvatarFallback>{initials(u.name)}</AvatarFallback>
                    </Avatar>
                    <Link href={`/platform/users/${u.id}`} className="font-label text-foreground hover:underline">
                      {u.name}
                    </Link>
                  </span>
                </TableCell>
                <TableCell>{u.role}</TableCell>
                <TableCell>
                  {u.passkeys ? users("access.passkey", { count: u.passkeys }) : users("access.code")}
                </TableCell>
                <TableCell>{seen(u)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </main>
  );
}
