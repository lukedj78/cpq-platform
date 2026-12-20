import { PACK_CHECKS } from "@cpq-platform/engine";
import { type PackVersionRow, platformPackService, ServiceError } from "@cpq-platform/services";
import { Alert, AlertDescription, AlertTitle } from "@cpq-platform/ui/components/alert";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { buttonVariants } from "@cpq-platform/ui/components/button-variants";
import { Card, CardContent, CardHeader, CardTitle } from "@cpq-platform/ui/components/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@cpq-platform/ui/components/item";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@cpq-platform/ui/components/tabs";
import { cn } from "@cpq-platform/ui/lib/cn";
import { notFound } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { ConsolePage } from "@/components/platform/console-frame";
import { Link } from "@/i18n/navigation";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";
import { PackAccess } from "../_components/pack-access";
import { PACK_ACCESS_FORM } from "../_components/pack-access-form";
import { type PublishFacts, PublishPackButton, PublishPackDialog } from "../_components/publish-pack";
import { UploadPackButton } from "../_components/upload-pack";
import { WithdrawPackButton } from "../_components/withdraw-pack";

type T = Awaited<ReturnType<typeof getTranslations<"PlatformPacks.detail">>>;
type Top = Awaited<ReturnType<typeof getTranslations<"PlatformPacks">>>;
type F = Awaited<ReturnType<typeof getFormatter>>;

const COLUMNS = ["attributes", "formulas", "constraints", "rules", "modules", "priceLists"] as const;

const statusVariant = { draft: "warning", published: "success", withdrawn: "neutral" } as const;

function VersionRow({
  pack,
  v,
  builtIn,
  t,
  top,
  format,
}: {
  pack: { id: string; name: string };
  v: PackVersionRow;
  builtIn: boolean;
  t: T;
  top: Top;
  format: F;
}) {
  const date = (d: Date) => format.dateTime(d, { day: "numeric", month: "short" });
  const line = builtIn
    ? t("row.builtIn")
    : v.status === "withdrawn" && v.withdrawnAt
      ? t("row.withdrawn", { date: date(v.withdrawnAt) })
      : v.status === "published" && v.publishedAt
        ? t("row.published", { date: date(v.publishedAt), by: v.by ?? "" })
        : t("row.draft", { date: date(v.uploadedAt), by: v.by ?? "" });
  return (
    <Item size="version">
      {/* The version opens its report (P28); the row keeps its Ritira, so the title is the link over it. */}
      <ItemTitle render={<Link href={`/platform/packs/${pack.id}/versions/${v.version}`} />}>
        <span className="font-mono">v{v.version}</span>
      </ItemTitle>
      <ItemContent>
        <ItemDescription size="caption">{line}</ItemDescription>
      </ItemContent>
      <ItemActions>
        {v.ok ? (
          <Badge variant="success" className="max-md:hidden">
            <Icon name="check" />
            {top("validation.passed")}
          </Badge>
        ) : (
          <Badge variant="destructive" className="max-md:hidden">
            <Icon name="circle-alert" />
            {top("validation.errors", { count: v.errors })}
          </Badge>
        )}
        <Badge variant={statusVariant[v.status]}>{t(`rowStatus.${v.status}`)}</Badge>
        {v.status === "published" && !builtIn ? (
          <WithdrawPackButton packId={pack.id} name={pack.name} version={v.version} tenants={v.tenants} />
        ) : null}
      </ItemActions>
    </Item>
  );
}

/** Wireframe P9: one industry pack, what it holds, its versions and the tenants who use it. */
export default async function PlatformPackPage({ params }: PageProps<"/[locale]/platform/packs/[id]">) {
  const { id } = await params;
  const ctx = await getPlatformContext();
  const db = getDb();
  const pack = await platformPackService.get(db, ctx, id).catch((e) => {
    if (e instanceof ServiceError && e.code === "not_found") notFound();
    throw e;
  });
  const [t, top, report, format, locale, access, packs] = await Promise.all([
    getTranslations("PlatformPacks.detail"),
    getTranslations("PlatformPacks"),
    getTranslations("PlatformPacks.report"),
    getFormatter(),
    getLocale(),
    platformPackService.access(db, ctx, id),
    platformPackService.list(db, ctx),
  ]);
  const refs = packs.map((p) => ({
    id: p.id,
    name: p.name,
    version: p.latest.version,
    draft: p.latest.status === "draft",
  }));
  const { latest } = pack;
  const draft = latest.status === "draft" ? latest : null;
  const products = pack.report.products;
  const facts: PublishFacts | null =
    draft && draft.ok
      ? {
          packId: id,
          name: pack.name,
          version: draft.version,
          products: products.map((p) => p.label),
          checks: PACK_CHECKS.length,
          passed: pack.report.checks.filter((c) => c.status === "passed").length,
          warnings: pack.report.findings
            .filter((f) => f.level === "warning")
            .map((f) =>
              report.has(`code.${f.code}`)
                ? report(`code.${f.code}`, { file: f.file ?? "", path: f.path ?? "", ...f.params })
                : f.message,
            ),
        }
      : null;
  const reportHref = (version: number) => `/platform/packs/${id}/versions/${version}` as const;

  const badges = (
    <span className="flex gap-1.5">
      {draft ? <Badge variant="warning">{t("badge.draft", { version: draft.version })}</Badge> : null}
      {pack.published !== null ? (
        <Badge variant="success">{t("badge.published", { version: pack.published })}</Badge>
      ) : null}
      {access.audience === "selected" ? (
        <Badge variant="neutral">{t("badge.limited", { count: access.tenants.filter((x) => x.chosen).length })}</Badge>
      ) : null}
    </span>
  );
  const versions = (
    <ItemGroup gap={0}>
      {pack.versions.map((v) => (
        <VersionRow key={v.version} pack={pack} v={v} builtIn={pack.builtIn} t={t} top={top} format={format} />
      ))}
    </ItemGroup>
  );

  // The phone's bar; the Tenant tab brings its own (Salva) and hides this one.
  const bar = (
    <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
      <span className="contents group-has-[[data-pack-access]]/page:hidden">
        {facts && draft ? (
          <PublishPackButton version={draft.version} size="bar" />
        ) : (
          <UploadPackButton packs={refs} size="bar" label={t("uploadNextShort")} />
        )}
      </span>
      <span className="hidden group-has-[[data-pack-access]]/page:contents">
        <Button type="submit" form={PACK_ACCESS_FORM} size="bar">
          {t("saveAccess")}
        </Button>
      </span>
    </div>
  );

  return (
    <main className="group/page flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <ConsolePage
        section={top("crumb")}
        crumb={pack.name}
        title={pack.name}
        detail={top("console")}
        back="/platform/packs"
      />
      <PageHeader
        className="max-md:hidden"
        eyebrow={t("eyebrow", { id })}
        title={pack.name}
        status={badges}
        actions={
          draft ? (
            <>
              <Button variant="outline" render={<Link href={reportHref(draft.version)} />}>
                <Icon name="file-check" />
                {t("report")}
              </Button>
              {facts ? (
                <PublishPackButton version={draft.version} />
              ) : (
                <UploadPackButton packs={refs} label={t("uploadNext")} />
              )}
            </>
          ) : (
            <>
              <a
                href={`/${locale}/platform/packs/${id}/versions/${latest.version}/pack.zip`}
                download
                className={cn(buttonVariants({ variant: "outline" }))}
              >
                <Icon name="download" />
                {t("download", { version: latest.version })}
              </a>
              <UploadPackButton packs={refs} label={t("uploadNext")} />
            </>
          )
        }
      />
      <Tabs defaultValue="content" phone="page">
        <TabsList variant="page" phone="pills">
          <TabsTrigger value="content">{t("tabs.content")}</TabsTrigger>
          <TabsTrigger value="versions">{t("tabs.versions")}</TabsTrigger>
          <TabsTrigger value="tenants">{t("tabs.tenants")}</TabsTrigger>
          <TabsTrigger value="log" className="max-md:hidden">
            {t("tabs.log")}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="content">
          <div className="flex flex-col gap-6">
            <div className="grid grid-cols-[1.6fr_1fr] items-start gap-5 max-md:hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("columns.product")}</TableHead>
                    {COLUMNS.map((k) => (
                      <TableHead key={k} numeric>
                        {t(`columns.${k}`)}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>
                        <span className="grid leading-tight">
                          <span className="font-label">{p.label}</span>
                          <small className="font-mono text-caption text-muted-foreground">{p.id}</small>
                        </span>
                      </TableCell>
                      {COLUMNS.map((k) => (
                        <TableCell key={k} numeric>
                          <span className="font-mono">{p[k]}</span>
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Card size="list">
                <CardHeader>
                  <CardTitle>{t("versions")}</CardTitle>
                </CardHeader>
                <CardContent>{versions}</CardContent>
              </Card>
            </div>
            <ul className="flex flex-col gap-3.5 md:hidden">
              {products.map((p) => (
                <li key={p.id}>
                  <Card padding="row">
                    <span className="grid min-w-0">
                      <span className="truncate font-label">{p.label}</span>
                      <small className="truncate text-caption text-muted-foreground">
                        {t("productLine", {
                          attributes: p.attributes,
                          constraints: p.constraints,
                          rules: p.rules,
                          priceLists: p.priceLists,
                        })}
                      </small>
                    </span>
                  </Card>
                </li>
              ))}
            </ul>
            <Alert appearance="accent" className="max-md:hidden">
              <Icon name="info" />
              <AlertTitle>{t("copyTitle")}</AlertTitle>
              <AlertDescription>{t("copyText")}</AlertDescription>
            </Alert>
          </div>
        </TabsContent>
        <TabsContent value="versions">
          <Card>
            <CardContent>{versions}</CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="tenants">
          <PackAccess packId={id} audience={access.audience} tenants={access.tenants} />
        </TabsContent>
        <TabsContent value="log">
          <Empty>
            <EmptyHeader>
              <EmptyTitle>{t("logTitle")}</EmptyTitle>
              <EmptyDescription>{t("logSoon")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </TabsContent>
      </Tabs>
      {bar}
      {facts ? <PublishPackDialog facts={facts} /> : null}
    </main>
  );
}
