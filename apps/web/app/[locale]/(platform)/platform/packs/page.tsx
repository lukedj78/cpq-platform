import { type PackSummary, platformPackService } from "@cpq-platform/services";
import { Avatar, AvatarFallback } from "@cpq-platform/ui/components/avatar";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Card } from "@cpq-platform/ui/components/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Stat, StatDescription, StatLabel, StatValue } from "@cpq-platform/ui/components/stat";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getDb } from "@/lib/server/db";
import { getPlatformContext } from "@/lib/server/platform";
import { UploadPackButton } from "./_components/upload-pack";

type T = Awaited<ReturnType<typeof getTranslations<"PlatformPacks">>>;

/** "Tende e pergole" → "TP"; one word → its first two letters ("Biciclette" → "BI"). */
const packInitials = (name: string) => {
  const words = name.split(/\s+/).filter((w) => w.length > 2);
  const [first, second] = words;
  if (!first) return "?";
  return (second ? `${first.charAt(0)}${second.charAt(0)}` : first.slice(0, 2)).toUpperCase();
};

function Validation({ p, t }: { p: PackSummary; t: T }) {
  return p.latest.ok ? (
    <Badge variant="success">
      <Icon name="check" />
      {t("validation.passed")}
    </Badge>
  ) : (
    <Badge variant="destructive">
      <Icon name="circle-alert" />
      {t("validation.errors", { count: p.latest.errors })}
    </Badge>
  );
}

const statusVariant = { draft: "warning", published: "success", withdrawn: "neutral" } as const;

function Status({ p, t }: { p: PackSummary; t: T }) {
  return <Badge variant={statusVariant[p.latest.status]}>{t(`status.${p.latest.status}`)}</Badge>;
}

/** Wireframe P6: the industry packs, built-in and uploaded, with their latest version and its validation. */
export default async function PlatformPacksPage() {
  const ctx = await getPlatformContext();
  const db = getDb();
  const [t, packs, tenants] = await Promise.all([
    getTranslations("PlatformPacks"),
    platformPackService.list(db, ctx),
    platformPackService.tenantsUsing(db, ctx),
  ]);
  const published = packs.filter((p) => p.published !== null);
  const drafts = packs.filter((p) => p.latest.status === "draft" && !p.latest.ok);
  const products = (list: PackSummary[]) => list.reduce((n, p) => n + p.productLabels.length, 0);
  const refs = packs.map((p) => ({
    id: p.id,
    name: p.name,
    version: p.latest.version,
    draft: p.latest.status === "draft",
  }));
  const upload = <UploadPackButton packs={refs} />;

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
      <PageHeader
        className="max-md:hidden"
        title={t("title")}
        description={t("description")}
        actions={
          <>
            <Button variant="outline" aria-disabled title={t("soon")}>
              <Icon name="file-text" />
              {t("format")}
            </Button>
            {upload}
          </>
        }
      />
      {packs.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>{upload}</EmptyContent>
        </Empty>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-4 max-md:hidden">
            {(
              [
                ["packs", packs.length, t("stats.packsDetail", { count: published.length })],
                ["products", products(packs), t("stats.productsDetail", { count: products(published) })],
                ["tenants", tenants, ""],
                ["drafts", drafts.length, drafts.map((p) => `${p.name} v${p.latest.version}`).join(", ")],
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
          <ul className="flex flex-col gap-3.5 md:hidden">
            {packs.map((p) => (
              <li key={p.id}>
                <Card padding="row" render={<Link href={`/platform/packs/${p.id}`} />}>
                  <span className="flex items-center gap-2.5">
                    <span className="grid min-w-0 flex-1">
                      <span className="truncate font-label">{p.name}</span>
                      <small className="truncate text-caption text-muted-foreground">
                        {t("phoneLine", {
                          version: p.latest.version,
                          products: p.productLabels.join(", "),
                          tenants: p.tenants,
                        })}
                      </small>
                    </span>
                    <Status p={p} t={t} />
                  </span>
                </Card>
              </li>
            ))}
          </ul>
          <div className="max-md:hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("columns.pack")}</TableHead>
                  <TableHead>{t("columns.version")}</TableHead>
                  <TableHead>{t("columns.products")}</TableHead>
                  <TableHead>{t("columns.validation")}</TableHead>
                  <TableHead numeric>{t("columns.tenants")}</TableHead>
                  <TableHead>{t("columns.status")}</TableHead>
                  <TableHead>
                    <span className="sr-only">{t("columns.open")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {packs.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <span className="flex items-center gap-2.5">
                        <Avatar size="brand" aria-hidden="true">
                          <AvatarFallback>{packInitials(p.name)}</AvatarFallback>
                        </Avatar>
                        <span className="grid leading-tight">
                          <span className="font-label">{p.name}</span>
                          <small className="font-mono text-caption text-muted-foreground">{p.id}</small>
                        </span>
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono">v{p.latest.version}</span>
                    </TableCell>
                    <TableCell>{p.productLabels.join(", ")}</TableCell>
                    <TableCell>
                      <Validation p={p} t={t} />
                    </TableCell>
                    <TableCell numeric>
                      <span className="font-mono">{p.tenants}</span>
                    </TableCell>
                    <TableCell>
                      <Status p={p} t={t} />
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t("open", { name: p.name })}
                        render={<Link href={`/platform/packs/${p.id}`} />}
                      >
                        <Icon name="chevron-right" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
            <UploadPackButton size="bar" packs={refs} />
          </div>
        </>
      )}
    </main>
  );
}
