/**
 * The demo catalogue: an organization with one published product for each industry pack, ready to configure and
 * quote. Idempotent: run it again and nothing changes, except that a newer pack updates its product.
 *
 *   DATABASE_URL=… pnpm --filter @cpq-platform/services seed:demo [--owner=<email>]
 *
 * `--owner` makes a user who already signed up an owner of the organization, so they can open it in the app.
 */
import { createDb } from "@cpq-platform/db";
import { DEMO_ORG, demoProducts } from "./demo-catalogue.ts";
import { demoOrganization, demoOwner, demoProduct } from "./demo-product.ts";

const ownerEmail = process.argv
  .slice(2)
  .find((a) => a.startsWith("--owner="))
  ?.slice("--owner=".length);
const db = createDb(process.env.DATABASE_URL);
const ctx = await demoOrganization(db, DEMO_ORG);
for (const p of demoProducts) console.log(`${DEMO_ORG.slug}/${(await demoProduct(db, ctx, p)).key}`);
if (ownerEmail) {
  await demoOwner(db, ctx, ownerEmail);
  console.log("owner added");
}
process.exit(0);
