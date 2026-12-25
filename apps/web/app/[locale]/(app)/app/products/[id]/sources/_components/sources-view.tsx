"use client";

import type { DocumentKind } from "@cpq-platform/services";
import { Badge } from "@cpq-platform/ui/components/badge";
import { Button } from "@cpq-platform/ui/components/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@cpq-platform/ui/components/empty";
import { Icon } from "@cpq-platform/ui/components/icon";
import { Item, ItemContent, ItemDescription, ItemTitle } from "@cpq-platform/ui/components/item";
import { PageHeader } from "@cpq-platform/ui/components/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { Tabs, TabsList, TabsTrigger } from "@cpq-platform/ui/components/tabs";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { FramePage } from "@/components/app/app-frame";
import { useRouter } from "@/i18n/navigation";
import { STUDIO_TABS, studioTabHref } from "../../versions/_components/version-history";
import { UploadDocumentsDialog } from "./upload-documents";

export interface SourceRow {
  id: string;
  name: string;
  kind: DocumentKind;
  pages: number | null;
  /** «2 dic» */
  uploaded: string;
  /** 0 today, 1 yesterday: said in words. */
  daysAgo: number;
}

/** Board F10: the documents a product's model comes from, each to open; «Carica» adds more (F2). */
export function SourcesView({
  productId,
  code,
  label,
  prefix,
  policy,
  canUpload,
  uploading,
  documents,
}: {
  productId: string;
  code: string;
  label: string;
  /** The organization's folder in the file store: every upload goes under it. */
  prefix: string;
  policy: { contentTypes: readonly string[]; maxBytes: number };
  canUpload: boolean;
  /** The upload dialog is open (?upload). */
  uploading: boolean;
  documents: SourceRow[];
}) {
  const t = useTranslations("Sources");
  const ts = useTranslations("Studio");
  const router = useRouter();
  const here = `/app/products/${productId}/sources`;
  const when = (d: SourceRow) => (d.daysAgo === 0 ? t("today") : d.daysAgo === 1 ? t("yesterday") : d.uploaded);
  const upload = canUpload ? (
    <Button onClick={() => router.push(`${here}?upload`)}>
      <Icon name="upload" />
      {t("upload")}
    </Button>
  ) : null;

  return (
    <>
      <FramePage
        crumb={[{ label: code, href: `/app/products/${productId}` }, t("crumb")]}
        title={t("phoneTitle", { code })}
        back={`/app/products/${productId}`}
      />
      <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
        <PageHeader className="max-md:hidden" eyebrow={code} title={label} description={t("intro")} actions={upload} />
        <Tabs
          value="overview"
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
        {documents.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Icon name="file-text" />
              </EmptyMedia>
              <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("emptyText")}</EmptyDescription>
            </EmptyHeader>
            <span className="max-md:hidden">{upload}</span>
          </Empty>
        ) : (
          <>
            <ul className="m-0 flex list-none flex-col gap-3.5 p-0 md:hidden">
              {documents.map((d) => (
                <li key={d.id}>
                  <Item
                    variant="card"
                    size="entry"
                    className="w-full"
                    render={
                      <NextLink href={`/api/documents/${d.id}/file`} target="_blank" rel="noopener" prefetch={false} />
                    }
                  >
                    <ItemContent>
                      <ItemTitle>{d.name}</ItemTitle>
                      <ItemDescription size="detail">
                        {d.pages === null ? t(`kinds.${d.kind}`) : t("pagesShort", { count: d.pages })}
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                </li>
              ))}
            </ul>
            <Table className="max-md:hidden">
              <TableHeader>
                <TableRow>
                  <TableHead>{t("columns.source")}</TableHead>
                  <TableHead>{t("columns.kind")}</TableHead>
                  <TableHead numeric>{t("columns.pages")}</TableHead>
                  <TableHead numeric>{t("columns.elements")}</TableHead>
                  <TableHead>{t("columns.uploaded")}</TableHead>
                  <TableHead>
                    <span className="sr-only">{t("columns.actions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {documents.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell mono>{d.name}</TableCell>
                    <TableCell>
                      <Badge variant="neutral">{t(`kinds.${d.kind}`)}</Badge>
                    </TableCell>
                    <TableCell numeric>{d.pages ?? "–"}</TableCell>
                    <TableCell numeric>–</TableCell>
                    <TableCell>{when(d)}</TableCell>
                    <TableCell className="text-end">
                      <Button
                        variant="ghost"
                        size="sm"
                        // The file comes from the API, outside the locale's pages.
                        render={
                          <NextLink
                            href={`/api/documents/${d.id}/file`}
                            target="_blank"
                            rel="noopener"
                            prefetch={false}
                          />
                        }
                      >
                        <Icon name="eye" />
                        {t("open")}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        )}
        {upload ? (
          <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex gap-2 border-t border-border bg-background px-4 pt-3 pb-7 md:hidden">
            <Button size="bar" onClick={() => router.push(`${here}?upload`)}>
              <Icon name="upload" />
              {t("upload")}
            </Button>
          </div>
        ) : null}
      </main>
      {canUpload ? (
        <UploadDocumentsDialog
          open={uploading}
          productId={productId}
          code={code}
          prefix={prefix}
          policy={policy}
          onClose={() => router.replace(here)}
        />
      ) : null}
    </>
  );
}
