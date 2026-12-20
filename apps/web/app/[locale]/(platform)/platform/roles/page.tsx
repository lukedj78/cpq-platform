import { operatorRoles, platformCan, platformPermissionRows } from "@cpq-platform/auth/permissions";
import { platformUserService } from "@cpq-platform/services";
import { Card } from "@cpq-platform/ui/components/card";
import { Checkbox } from "@cpq-platform/ui/components/checkbox";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { getTranslations } from "next-intl/server";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";

/**
 * Board P20: what each platform role may do in the console, read from the same definition the server enforces, and
 * how many people hold it. Read-only: the roles are fixed in code and change with a release; a person's role is given
 * on their page (P17).
 */
export default async function PlatformRolesPage() {
  const ctx = await getPlatformContext();
  const [t, names, counts] = await Promise.all([
    getTranslations("PlatformRolesPage"),
    getTranslations("PlatformRoles"),
    platformUserService.roleCounts(getDb(), ctx),
  ]);
  const people = (role: string) => t("people", { count: counts[role] ?? 0 });
  // On a phone, a line a role: everything, everything but a couple, or what it holds.
  const summary = (role: string) => {
    const held = platformPermissionRows.filter((p) => platformCan(role, p.check)).map((p) => t(`short.${p.key}`));
    const missing = platformPermissionRows.filter((p) => !platformCan(role, p.check)).map((p) => t(`short.${p.key}`));
    if (missing.length === 0) return t("all");
    if (missing.length <= 2) return t("allBut", { list: missing.join(` ${t("and")} `) });
    return held.join(", ");
  };
  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <PageHeader className="max-md:hidden" title={t("title")} description={t("description")} />
      <ul className="flex flex-col gap-3.5 md:hidden">
        {operatorRoles.map((role) => (
          <li key={role}>
            <Card padding="row">
              <span className="grid min-w-0">
                <span className="truncate font-label">{names(role)}</span>
                <small className="text-caption text-muted-foreground">
                  {summary(role)} · {people(role)}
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
              <TableHead>{t("permission")}</TableHead>
              {operatorRoles.map((role) => (
                <TableHead key={role}>
                  {names(role)}
                  <small className="block text-caption font-normal normal-case tracking-normal text-muted-foreground">
                    {people(role)}
                  </small>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {platformPermissionRows.map((p) => (
              <TableRow key={p.key}>
                <TableCell>
                  <span className="grid">
                    <span className="font-label">{t(`rows.${p.key}.name`)}</span>
                    <small className="text-caption text-muted-foreground">{t(`rows.${p.key}.detail`)}</small>
                  </span>
                </TableCell>
                {operatorRoles.map((role) => (
                  <TableCell key={role}>
                    <Checkbox
                      readOnly
                      checked={platformCan(role, p.check)}
                      aria-label={t("holds", { role: names(role), permission: t(`rows.${p.key}.name`) })}
                    />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-label text-muted-foreground max-md:hidden">{t("note")}</p>
    </main>
  );
}
