"use client";

import { Badge } from "@cpq-platform/ui/components/badge";
import { buttonClass } from "@cpq-platform/ui/components/button-variants";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@cpq-platform/ui/components/table";
import { Tabs, TabsList, TabsTrigger } from "@cpq-platform/ui/components/tabs";
import { useTranslations } from "next-intl";
import { FramePage } from "@/components/app/app-frame";
import { Link, useRouter } from "@/i18n/navigation";
import { TestsViews } from "../../../_components/tests-views";
import { STUDIO_TABS, studioTabHref } from "../../../versions/_components/version-history";

interface Run {
  number: number;
  when: string;
  model: string;
  passed: number;
  total: number;
  duration: string;
  by: string;
}

export function TestRuns({
  productId,
  code,
  name,
  runs,
}: {
  productId: string;
  code: string;
  name: string;
  runs: Run[];
}) {
  const t = useTranslations("TestRuns");
  const ts = useTranslations("Studio");
  const router = useRouter();
  const tests = studioTabHref(productId, "tests");
  const result = (r: Run) => (
    <Badge variant={r.passed === r.total ? "success" : "destructive"}>{`${r.passed}/${r.total}`}</Badge>
  );
  return (
    <>
      <FramePage
        crumb={[
          { label: code, href: `/app/products/${productId}` },
          { label: ts("tabs.tests"), href: tests },
          t("title"),
        ]}
        title={t("title")}
        detail={code}
        back={tests}
      />
      <main className="flex flex-1 flex-col gap-6 px-10 py-8 max-md:gap-3.5 max-md:p-4">
        <PageHeader className="max-md:hidden" eyebrow={`${code} · ${ts("tabs.tests")}`} title={name} />
        <Tabs
          value="tests"
          onValueChange={(tab) => router.push(studioTabHref(productId, String(tab)))}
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
        <TestsViews productId={productId} view="runs" className="-mb-px max-md:hidden" />
        {runs.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Icon name="play" />
              </EmptyMedia>
              <EmptyTitle>{t("emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("emptyText")}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Link href={tests} className={buttonClass()}>
                {t("openTests")}
              </Link>
            </EmptyContent>
          </Empty>
        ) : (
          <>
            <ul className="flex flex-col gap-3.5 md:hidden">
              {runs.map((r) => (
                <li key={r.number}>
                  <Card padding="row">
                    <span className="flex items-center gap-2.5">
                      <span className="grid min-w-0 flex-1">
                        <span className="truncate font-label">{`#${r.number} · ${r.model}`}</span>
                        <small className="truncate text-caption text-muted-foreground">{`${r.when} · ${r.by}`}</small>
                      </span>
                      {result(r)}
                    </span>
                  </Card>
                </li>
              ))}
            </ul>
            <div className="max-md:hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("columns.run")}</TableHead>
                    <TableHead>{t("columns.when")}</TableHead>
                    <TableHead>{t("columns.model")}</TableHead>
                    <TableHead>{t("columns.result")}</TableHead>
                    <TableHead>{t("columns.duration")}</TableHead>
                    <TableHead>{t("columns.by")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {runs.map((r) => (
                    <TableRow key={r.number}>
                      <TableCell mono>{`#${r.number}`}</TableCell>
                      <TableCell>{r.when}</TableCell>
                      <TableCell mono>{r.model}</TableCell>
                      <TableCell>{result(r)}</TableCell>
                      <TableCell mono>{r.duration}</TableCell>
                      <TableCell>{r.by}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </main>
    </>
  );
}
