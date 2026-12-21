import { can, modelService, packUpdateService } from "@cpq-platform/services";
import { getFormatter, getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { Overview } from "./_components/overview";
import { Studio } from "./_components/studio";
import type { TestCaseRow } from "./_components/tests-tab";

/** Wireframes D2, D45, D5, D6, D8, D9, D10, D11, D23–D25, D27, E1, E2: the product studio, form edition. */
const TABS = ["overview", "editor", "pricing", "drawing", "tests"] as const;

export default async function ProductPage({ params, searchParams }: PageProps<"/[locale]/app/products/[id]">) {
  const { id } = await params;
  const { tab } = await searchParams;
  // The version history moved to its own page (D11); an old link to the tab lands there.
  if (tab === "versions") redirect({ href: `/app/products/${id}/versions`, locale: await getLocale() });
  const initialTab = TABS.find((x) => x === tab) ?? "overview";
  const ctx = await getServiceContext();
  const db = getDb();
  const format = await getFormatter();
  const [overview, draft, versions, tests, update] = await Promise.all([
    modelService.getOverview(db, ctx, id),
    modelService.getDraft(db, ctx, id),
    modelService.listVersions(db, ctx, id),
    modelService.listTestCases(db, ctx, id),
    packUpdateService.available(db, ctx, id),
  ]);
  return (
    <Studio
      key={versions[0]?.id ?? "unpublished"}
      productId={id}
      initialDraft={draft}
      versions={versions.map((v) => ({
        id: v.id,
        number: v.number,
        note: v.note,
        publishedAt: format.dateTime(v.publishedAt, { dateStyle: "medium", timeStyle: "short" }),
      }))}
      tests={tests.map((tc) => ({
        id: tc.id,
        name: tc.name,
        selections: tc.selections as TestCaseRow["selections"],
        expectation: tc.expectation as TestCaseRow["expectation"],
      }))}
      permissions={{
        edit: can(ctx, "model:edit"),
        approve: can(ctx, "model:approve"),
        publish: can(ctx, "model:publish"),
      }}
      userId={ctx.userId}
      code={productCode(overview.key)}
      configureHref={overview.published ? `/app/configure/${id}` : null}
      update={update}
      overview={<Overview overview={overview} update={update} />}
      initialTab={initialTab}
    />
  );
}
