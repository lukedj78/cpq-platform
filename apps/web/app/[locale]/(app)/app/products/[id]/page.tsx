import { can, modelService } from "@cpq-platform/services";
import { getFormatter } from "next-intl/server";
import { getServiceContext } from "@/lib/server/context";
import { getDb } from "@/lib/server/db";
import { Studio } from "./_components/studio";
import type { TestCaseRow } from "./_components/tests-tab";

/** Wireframes D2, D5, D6, D8, D9, D10, D11, D23–D25, D27, E1, E2: the product studio, form edition. */
export default async function ProductPage({ params }: PageProps<"/[locale]/app/products/[id]">) {
  const { id } = await params;
  const ctx = await getServiceContext();
  const db = getDb();
  const format = await getFormatter();
  const [draft, versions, tests] = await Promise.all([
    modelService.getDraft(db, ctx, id),
    modelService.listVersions(db, ctx, id),
    modelService.listTestCases(db, ctx, id),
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
    />
  );
}
