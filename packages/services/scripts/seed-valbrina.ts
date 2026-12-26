/**
 * The made-up company behind the demo site (boards V1, V2): Valbrina Serramenti, with the windows pack's
 * product published and the widget switched on, price shown. Idempotent: run it again and nothing changes.
 *
 *   DATABASE_URL=… pnpm --filter @cpq-platform/services exec node --experimental-transform-types scripts/seed-valbrina.ts [--owner=<email>] [allowed-domain …]
 *
 * It also brings the product to the newest windows pack (pack update, four eyes: the seed and its reviewer).
 * `--owner` makes a user who already signed up an owner of Valbrina, so they can open its requests in the app.
 */
import { createDb } from "@cpq-platform/db";
import { widgetService } from "../src/index.ts";
import { demoOrganization, demoOwner, demoProduct } from "./demo-product.ts";

const args = process.argv.slice(2);
const ownerEmail = args.find((a) => a.startsWith("--owner="))?.slice("--owner=".length);
const allowedDomains = args.filter((a) => !a.startsWith("--"));
const db = createDb(process.env.DATABASE_URL);
const ORG = { id: "demo-valbrina", name: "Valbrina Serramenti", slug: "valbrina" };
const ctx = await demoOrganization(db, ORG);
const product = await demoProduct(db, ctx, {
  template: "serramenti/finestra",
  configurator: "Finestre",
  name: "Finestra a battente",
});
await widgetService.saveSettings(db, ctx, {
  enabled: true,
  showPrice: true,
  productIds: [product.id],
  allowedDomains,
});
if (ownerEmail) {
  await demoOwner(db, ctx, ownerEmail);
  console.log("owner added");
}
console.log(`/embed/${ORG.slug}/${product.key}`);
process.exit(0);
