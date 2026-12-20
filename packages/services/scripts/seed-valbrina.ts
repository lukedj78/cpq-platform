/**
 * The made-up company behind the demo site (boards V1, V2): Valbrina Serramenti, with the windows pack's
 * product published and the widget switched on, price shown. Idempotent: run it again and nothing changes.
 *
 *   DATABASE_URL=… pnpm --filter @cpq-platform/services exec node --experimental-transform-types scripts/seed-valbrina.ts [allowed-domain …]
 */
import { createDb, schema } from "@cpq-platform/db";
import { eq } from "drizzle-orm";
import { configuratorService, modelService, packCatalogue, type ServiceContext, widgetService } from "../src/index.ts";

const db = createDb(process.env.DATABASE_URL);
const ORG = { id: "demo-valbrina", name: "Valbrina Serramenti", slug: "valbrina" };
// Four eyes on publishing (ADR 0004): one seeds and asks for the review, the other approves.
const owner: ServiceContext = { organizationId: ORG.id, userId: "demo-seed", role: "owner", channel: "ui" };
const reviewer = "demo-seed-reviewer";

const [org] = await db.select().from(schema.organization).where(eq(schema.organization.slug, ORG.slug));
if (!org) await db.insert(schema.organization).values({ ...ORG, createdAt: new Date() });
const organizationId = org?.id ?? ORG.id;
const ctx = { ...owner, organizationId };

const pack = (await packCatalogue(db, organizationId)).find((p) => p.packId === "serramenti");
if (!pack) throw new Error("no windows pack in the catalogue");
const lines = await configuratorService.list(db, ctx);
const line =
  lines.find((c) => c.sector === "serramenti") ??
  (await configuratorService.create(db, ctx, { name: "Finestre", sector: "serramenti" }));
const key = pack.document.model.id;
let product = (await modelService.listProducts(db, ctx)).find((p) => p.key === key);
if (!product) {
  await modelService.createFromPack(db, ctx, { configuratorId: line.id, packId: pack.id, name: "Finestra a battente" });
  product = (await modelService.listProducts(db, ctx)).find((p) => p.key === key);
}
if (!product) throw new Error("product not created");
const published = await modelService.getLatestVersion(db, ctx, product.id).then(
  () => true,
  () => false,
);
if (!published) {
  const draft = await modelService.getDraft(db, ctx, product.id);
  if (draft.status === "editing") await modelService.requestReview(db, ctx, product.id);
  if (draft.status !== "approved") await modelService.approve(db, { ...ctx, userId: reviewer }, product.id);
  await modelService.publish(db, ctx, product.id);
}
await widgetService.saveSettings(db, ctx, {
  enabled: true,
  showPrice: true,
  productIds: [product.id],
  allowedDomains: process.argv.slice(2),
});
console.log(`/embed/${ORG.slug}/${product.key}`);
process.exit(0);
