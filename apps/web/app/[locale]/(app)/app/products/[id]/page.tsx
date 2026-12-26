import {
  can,
  eveTestsService,
  modelService,
  organizationSettingsService,
  packUpdateService,
} from "@cpq-platform/services";
import { getFormatter, getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { Overview } from "./_components/overview";
import { Studio } from "./_components/studio";
import type { TestCaseRow } from "./_components/tests-tab";

/** Wireframes D2, D45, D5, D6, D8, D9, D10, D11, D23–D25, D27, E1, E2: the product studio, form edition. */

export default async function ProductPage({ params, searchParams }: PageProps<"/[locale]/app/products/[id]">) {
  const { id } = await params;
  const { tab } = await searchParams;
  // The version history moved to its own page (D11); an old link to the tab lands there.
  if (tab === "versions") redirect({ href: `/app/products/${id}/versions`, locale: await getLocale() });
  // The model is read, changed, approved and published in the editor alone.
  if (tab === "editor") redirect({ href: `/app/products/${id}/editor`, locale: await getLocale() });
  const ctx = await getServiceContext();
  const db = getDb();
  const format = await getFormatter();
  const [overview, draft, versions, tests, proposedTests, update, defaults] = await found(
    Promise.all([
      modelService.getOverview(db, ctx, id),
      modelService.getDraft(db, ctx, id),
      modelService.listVersions(db, ctx, id),
      modelService.listTestCases(db, ctx, id),
      eveTestsService.waiting(db, ctx, id),
      packUpdateService.available(db, ctx, id),
      organizationSettingsService.defaults(db, ctx.organizationId),
    ]),
  );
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
      proposedTests={proposedTests}
      canEdit={can(ctx, "model:edit")}
      code={productCode(overview.key)}
      configureHref={overview.published ? `/app/configure/${id}` : null}
      update={update}
      priceDefaults={{ currency: defaults.currency, vatBasisPoints: defaults.vatBasisPoints }}
      overview={<Overview overview={overview} update={update} />}
    />
  );
}
