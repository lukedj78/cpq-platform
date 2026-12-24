"use client";

import { Badge } from "@cpq-platform/ui/components/badge";
import { buttonClass } from "@cpq-platform/ui/components/button-variants";
import { Empty, EmptyDescription, EmptyHeader } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup } from "@cpq-platform/ui/components/item";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { Tabs, TabsList, TabsTrigger } from "@cpq-platform/ui/components/tabs";
import { useTranslations } from "next-intl";
import { FramePage } from "@/components/app/app-frame";
import { Link, useRouter } from "@/i18n/navigation";
import { PublishDialog } from "../../_components/publish-dialog";
import { DeprecateVersionDialog } from "./deprecate-version";

export interface HistoryVersion {
  id: string;
  number: number;
  sha: string;
  approvedBy: string | null;
  configurations: number;
  /** 12 nov 2026 */
  date: string;
  /** 12 nov, on a phone */
  day: string;
  /** Deprecated (D28): it takes no new configuration. */
  deprecated: boolean;
}

export const STUDIO_TABS = ["overview", "pricing", "drawing", "tests", "versions", "settings"] as const;
/** The tabs with a page of their own; the others are the studio's. */
const PAGES = ["drawing", "versions", "settings"];
export const studioTabHref = (productId: string, tab: string) =>
  `/app/products/${productId}${PAGES.includes(tab) ? `/${tab}` : `?tab=${tab}`}`;

/** Wireframe D11: version history. The newest version is the one in use; each compares with the one before it. */
export function VersionHistoryView({
  productId,
  code,
  label,
  draft,
  warnings,
  versions,
  canDeprecate,
  deprecating,
  publishing,
}: {
  productId: string;
  code: string;
  label: string;
  /** null while nothing has been changed since the last publication. */
  draft: { number: number; sha: string; status: string; approvedBy: string | null } | null;
  /** How many the engine has on the draft. */
  warnings: number;
  versions: HistoryVersion[];
  /** The person may deprecate a version (D28). */
  canDeprecate: boolean;
  /** The version whose deprecation dialog is open (?deprecate=), from the URL. */
  deprecating: string | null;
  /** The publish dialog is open (?publish, D27): only on an approved draft, for who may publish. */
  publishing: boolean;
}) {
  const t = useTranslations("Versions");
  const ts = useTranslations("Studio");
  const router = useRouter();
  const studio = `/app/products/${productId}`;
  const compare = (v?: HistoryVersion) => `${studio}/versions/compare${v ? `?to=${v.id}` : ""}`;
  const badge = (v: HistoryVersion, i: number, phone = false) =>
    i === 0 ? (
      <Badge variant="success">{t("inUse", { number: v.number })}</Badge>
    ) : (
      <Badge variant="neutral">
        {phone ? t("short", { number: v.number }) : t(v.deprecated ? "deprecated" : "older", { number: v.number })}
      </Badge>
    );
  // A version can point only to one still in use; the newest is never deprecated (nothing would replace it).
  const replacements = (v: HistoryVersion) => versions.filter((o) => o.id !== v.id && !o.deprecated);
  const deprecatable = (v: HistoryVersion, i: number) => canDeprecate && i > 0 && !v.deprecated;
  const target = versions.find((v, i) => v.id === deprecating && deprecatable(v, i));
  const versionsUrl = `${studio}/versions`;

  return (
    <>
      <FramePage
        crumb={[{ label: code, href: `/app/products/${productId}` }, t("crumb")]}
        title={t("phoneTitle", { code })}
        back={studio}
      />
      <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
        <PageHeader
          className="max-md:hidden"
          eyebrow={code}
          title={label}
          actions={
            versions.length > 1 ? (
              <Link href={compare()} className={buttonClass({ variant: "outline" })}>
                <Icon name="arrow-right-left" />
                {t("compareTwo")}
              </Link>
            ) : null
          }
        />
        <Tabs
          value="versions"
          onValueChange={(next) => router.push(studioTabHref(productId, String(next)))}
          className="max-md:hidden"
        >
          <TabsList variant="page">
            {STUDIO_TABS.map((tab) => (
              <TabsTrigger key={tab} value={tab}>
                {ts(`tabs.${tab}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <p className="m-0 text-muted-foreground max-md:hidden">{t("intro")}</p>
        <div className="max-md:hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("columns.version")}</TableHead>
                <TableHead>{t("columns.hash")}</TableHead>
                <TableHead>{t("columns.approvedBy")}</TableHead>
                <TableHead>{t("columns.date")}</TableHead>
                <TableHead numeric>{t("columns.configurations")}</TableHead>
                <TableHead>
                  <span className="sr-only">{t("columns.actions")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {draft ? (
                <TableRow>
                  <TableCell>
                    <Badge variant="warning">{t("draft", { number: draft.number })}</Badge>
                  </TableCell>
                  <TableCell mono>{draft.sha}</TableCell>
                  <TableCell>{draft.approvedBy ?? "—"}</TableCell>
                  <TableCell>{t("inProgress")}</TableCell>
                  <TableCell numeric>—</TableCell>
                  <TableCell>
                    <Link href={`${studio}/editor`} className={buttonClass({ variant: "ghost" })}>
                      {t("open")}
                    </Link>
                  </TableCell>
                </TableRow>
              ) : null}
              {versions.map((v, i) => (
                <TableRow key={v.id}>
                  <TableCell>{badge(v, i)}</TableCell>
                  <TableCell mono>{v.sha}</TableCell>
                  <TableCell>{v.approvedBy ?? t("formerMember")}</TableCell>
                  <TableCell>{v.date}</TableCell>
                  <TableCell numeric>{v.configurations}</TableCell>
                  <TableCell>
                    <Link href={compare(v)} className={buttonClass({ variant: "ghost" })}>
                      <Icon name="arrow-right-left" />
                      {t("compare")}
                    </Link>
                    {deprecatable(v, i) ? (
                      <Link href={`${versionsUrl}?deprecate=${v.id}`} className={buttonClass({ variant: "ghost" })}>
                        <Icon name="archive" />
                        {t("deprecateAction")}
                      </Link>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {versions.length === 0 ? (
          <Empty className="md:hidden">
            <EmptyHeader>
              <EmptyDescription>{t("empty")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : null}
        <ItemGroup gap={14} className="md:hidden">
          {draft ? (
            <Item variant="outline" render={<Link href={`${studio}/editor`} />}>
              <ItemContent>
                <span>
                  <Badge variant="warning">{t("draft", { number: draft.number })}</Badge>
                </span>
                <ItemDescription size="code">
                  {draft.sha} · {t("inProgress")}
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                <Icon name="chevron-right" />
              </ItemActions>
            </Item>
          ) : null}
          {versions.map((v, i) => (
            <Item key={v.id} variant="outline" render={<Link href={compare(v)} />}>
              <ItemContent>
                <span>{badge(v, i, true)}</span>
                <ItemDescription size="code">
                  {v.sha} · {v.day}
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                <Icon name="chevron-right" />
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      </main>
      {target ? (
        <DeprecateVersionDialog
          productId={productId}
          version={target}
          others={replacements(target)}
          onClose={() => router.replace(versionsUrl)}
        />
      ) : null}
      {publishing && draft ? (
        <PublishDialog
          open
          onOpenChange={(open) => (open ? null : router.replace(versionsUrl))}
          productId={productId}
          draft={{ number: draft.number, sha: draft.sha, approvedByName: draft.approvedBy }}
          nextNumber={(versions[0]?.number ?? 0) + 1}
          warnings={warnings}
          onPublished={() => router.refresh()}
          onOpenTests={() => router.push(`${studio}?tab=tests`)}
        />
      ) : null}
    </>
  );
}
