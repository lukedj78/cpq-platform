import { modelService, type TestRunRow } from "@cpq-platform/services";
import { getLocale, getTranslations } from "next-intl/server";
import { productCode } from "@/lib/product-code";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { found } from "@/lib/server/found";
import { since } from "@/lib/time";
import { TestRuns } from "./_components/test-runs";

/** Board E6: every run of the product's tests, on which model, how it went and who asked for it. */
export default async function TestRunsPage({ params }: PageProps<"/[locale]/app/products/[id]/tests/runs">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  const db = getDb();
  const [t, locale] = await Promise.all([getTranslations("TestRuns"), getLocale()]);
  const [overview, runs] = await found(
    Promise.all([modelService.getOverview(db, ctx, id), modelService.listTestRuns(db, ctx, id)]),
  );
  const by = (r: TestRunRow) => {
    const who = r.channel === "eve" ? "eve" : (r.startedByName ?? "—");
    return r.reason === "manual" ? who : `${who} · ${t(`reason.${r.reason}`)}`;
  };
  return (
    <TestRuns
      productId={id}
      code={productCode(overview.key)}
      name={overview.name}
      runs={runs.map((r) => ({
        number: r.number,
        when: since(r.startedAt, locale),
        model: t(`target.${r.target}`, { number: r.targetNumber }),
        passed: r.passed,
        total: r.total,
        duration: t("ms", { count: r.durationMs }),
        by: by(r),
      }))}
    />
  );
}
