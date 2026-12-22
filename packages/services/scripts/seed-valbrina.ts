/**
 * The made-up company behind the demo site (boards V1, V2): Valbrina Serramenti, with the windows pack's
 * product published and the widget switched on, price shown. Idempotent: run it again and nothing changes.
 *
 *   DATABASE_URL=… pnpm --filter @cpq-platform/services exec node --experimental-transform-types scripts/seed-valbrina.ts [--owner=<email>] [allowed-domain …]
 *
 * It also brings the product to the newest windows pack (pack update, four eyes: the seed and its reviewer).
 * `--owner` makes a user who already signed up an owner of Valbrina, so they can open its requests in the app.
 */
import { createDb, schema } from "@cpq-platform/db";
import { and, eq } from "drizzle-orm";
import {
  configuratorService,
  modelService,
  packCatalogue,
  packUpdateService,
  type ServiceContext,
  widgetService,
} from "../src/index.ts";

const args = process.argv.slice(2);
const ownerEmail = args.find((a) => a.startsWith("--owner="))?.slice("--owner=".length);
const allowedDomains = args.filter((a) => !a.startsWith("--"));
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
// A newer windows pack (the 3D drawing, F3.10) reaches the demo product as any tenant's would: the update becomes the
// draft, the seed asks for its review, the reviewer approves, the seed publishes. Nothing when there is none.
const update = await packUpdateService.available(db, ctx, product.id);
if (update && !update.blocked) {
  await packUpdateService.createDraft(db, ctx, product.id);
  await modelService.requestReview(db, ctx, product.id);
  await modelService.approve(db, { ...ctx, userId: reviewer }, product.id);
  await modelService.publish(db, ctx, product.id);
  console.log(`pack update ${update.packId} ${update.from} → ${update.to}`);
} else if (update) console.log(`pack update blocked: ${update.blocked}`);
await widgetService.saveSettings(db, ctx, {
  enabled: true,
  showPrice: true,
  productIds: [product.id],
  allowedDomains,
});
if (ownerEmail) {
  const [u] = await db.select().from(schema.user).where(eq(schema.user.email, ownerEmail.toLowerCase()));
  if (!u) throw new Error("no user with that email: sign up in the app first");
  const [m] = await db
    .select()
    .from(schema.member)
    .where(and(eq(schema.member.organizationId, organizationId), eq(schema.member.userId, u.id)));
  if (!m)
    await db
      .insert(schema.member)
      .values({ id: crypto.randomUUID(), organizationId, userId: u.id, role: "owner", createdAt: new Date() });
  console.log("owner added");
}
console.log(`/embed/${ORG.slug}/${product.key}`);
process.exit(0);
