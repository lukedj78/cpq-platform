import { can, organizationPackService } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { DescriptionItem, DescriptionList } from "@cpq-platform/ui/components/description-list";
import { FieldDescription } from "@cpq-platform/ui/components/field";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@cpq-platform/ui/components/item";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { getLocale, getTranslations } from "next-intl/server";
import { FramePage } from "@/components/app/app-frame";
import { NoAccess } from "@/components/app/no-access";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { InstallPackButton, UninstallPackButton } from "../_components/pack-buttons";

/** A few of a list's names, then "…": what is inside, not all of it. */
const some = (names: string[], most: number) =>
  names.length > most ? `${names.slice(0, most).join(", ")}…` : names.join(", ");

/** Wireframe C30: what a pack holds, the version the organization has and what the newer one changes. */
export default async function PackPage({ params }: PageProps<"/[locale]/app/settings/packs/[id]">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  if (!can(ctx, "organization:update"))
    return <NoAccess role={ctx.role} needed="admin" support={ctx.readOnly ?? false} />;
  const [t, locale, pack] = await Promise.all([
    getTranslations("OrganizationPacks"),
    getLocale(),
    found(organizationPackService.get(getDb(), ctx, id)),
  ]);
  const { contents } = pack;
  const rules = contents.rules.map((r) => (typeof r === "string" ? r : (r[locale] ?? Object.values(r)[0] ?? "")));
  const rows = [
    {
      key: "templates",
      short: "templatesShort",
      count: contents.templates.length,
      examples: some(contents.templates, 3),
    },
    { key: "tables", short: "tables", count: contents.tables.length, examples: some(contents.tables, 3) },
    { key: "rules", short: "rulesShort", count: rules.length, examples: some(rules, 2) },
    { key: "drawings", short: "drawings", count: contents.drawings.length, examples: some(contents.drawings, 2) },
  ] as const;
  const versions = pack.update === null ? `v${pack.version}` : `v${pack.version} → v${pack.update}`;
  const button = (at: "card" | "bar") =>
    pack.installed && pack.update === null ? null : (
      <InstallPackButton
        packId={pack.id}
        name={pack.name}
        update={pack.update}
        icon={at === "card" && pack.update !== null}
        {...(at === "bar" ? { size: "bar" as const } : { className: "w-full" })}
      />
    );

  return (
    <>
      <FramePage crumb={pack.name} title={pack.name} detail={t("pack")} back="/app/settings/packs" />
      <div className="flex flex-col gap-5 max-md:hidden">
        <PageHeader
          as="h2"
          size="section"
          title={pack.name}
          status={pack.installed ? <Badge variant="success">{t("installed")}</Badge> : null}
          actions={pack.installed ? <UninstallPackButton packId={pack.id} name={pack.name} /> : null}
        />
        <div className="flex gap-5">
          <div className="flex min-w-0 flex-1">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("detail.content")}</TableHead>
                  <TableHead numeric>{t("detail.items")}</TableHead>
                  <TableHead>{t("detail.examples")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.key}>
                    <TableCell>{t(`detail.${r.key}`)}</TableCell>
                    <TableCell numeric>{r.count}</TableCell>
                    <TableCell>{r.examples || "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Card size="board" className="w-85.5 flex-none">
            <CardHeader>
              <CardTitle>{t("detail.version")}</CardTitle>
            </CardHeader>
            <CardContent gap="board" className="flex flex-col">
              <DescriptionList>
                {pack.installed ? (
                  <DescriptionItem term={t("detail.installedVersion")}>v{pack.version}</DescriptionItem>
                ) : null}
                <DescriptionItem term={t("detail.availableVersion")}>v{pack.update ?? pack.version}</DescriptionItem>
                {pack.news ? (
                  <DescriptionItem term={t("detail.newsLabel")} mono={false}>
                    {t("detail.newsLine", pack.news)}
                  </DescriptionItem>
                ) : null}
              </DescriptionList>
              {button("card")}
              <FieldDescription size="hint">
                {t(pack.installed ? (pack.update === null ? "detail.upToDate" : "detail.safe") : "detail.safeInstall")}
              </FieldDescription>
            </CardContent>
          </Card>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3.5 md:hidden">
        {rows.map((r) => (
          <Item key={r.key} variant="card" size="entry">
            <ItemContent>
              <ItemTitle>{t(`detail.${r.short}`)}</ItemTitle>
              <ItemDescription size="detail">{r.count}</ItemDescription>
            </ItemContent>
          </Item>
        ))}
        <DescriptionList>
          <DescriptionItem term={t("detail.version")}>{versions}</DescriptionItem>
        </DescriptionList>
        {pack.installed ? (
          <div className="flex">
            <UninstallPackButton packId={pack.id} name={pack.name} />
          </div>
        ) : null}
        {button("bar") ? (
          <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7">
            {button("bar")}
          </div>
        ) : null}
      </div>
    </>
  );
}
