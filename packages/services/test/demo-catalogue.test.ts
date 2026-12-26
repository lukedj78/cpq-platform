// The demo seed (F6.6.7): one product for each industry pack, published, that a salesperson can quote as it opens.
import { describe, expect, it } from "vitest";
import { DEMO_ORG, demoProducts } from "../scripts/demo-catalogue.ts";
import { demoOrganization, demoProduct } from "../scripts/demo-product.ts";
import { configurationService } from "../src/configurations.ts";
import { modelService } from "../src/models.ts";
import { packCatalogue } from "../src/packs.ts";
import { quoteService } from "../src/quotes.ts";
import { organizations, setup } from "./harness.ts";

const date = "2026-12-26";
const selections: Record<string, Record<string, string | number>> = {
  finestra: { tipologia: "due_ante", materiale: "pvc", larghezza: 1400, altezza: 1600 },
  pb_300: {},
};

describe("the demo catalogue", () => {
  it("has one published product for each pack, and running it again changes nothing", async () => {
    const db = await setup();
    const seed = async () => {
      const ctx = await demoOrganization(db, DEMO_ORG);
      for (const p of demoProducts) await demoProduct(db, ctx, p);
      const products = await modelService.listProducts(db, ctx);
      const versions = await Promise.all(products.map((p) => modelService.getLatestVersion(db, ctx, p.id)));
      return { ctx, names: products.map((p) => p.name).sort(), versions: versions.map((v) => v.id).sort() };
    };
    const first = await seed();
    expect(first.names).toEqual(["Finestra / portafinestra", "Pergola bioclimatica PB-300"]);
    const packs = new Set((await packCatalogue(db, DEMO_ORG.id)).map((t) => t.packId));
    expect(demoProducts.map((p) => p.template.split("/")[0]).sort()).toEqual([...packs].sort());
    expect(await seed()).toEqual(first);
  });

  it.each(demoProducts)("$template: a valid configuration and a reproducible quote", async (p) => {
    const db = await setup();
    const ctx = await demoOrganization(db, DEMO_ORG);
    const { id, key } = await demoProduct(db, ctx, p);
    const version = await modelService.getLatestVersion(db, ctx, id);
    const saved = await configurationService.save(db, ctx, {
      versionId: version.id,
      date,
      input: { name: "Prova", selections: selections[key] ?? {} },
    });
    expect(saved.status).toBe("valid");
    const created = await quoteService.create(db, ctx, {
      configurationId: saved.id,
      date,
      issuer: { name: DEMO_ORG.name },
    });
    const quote = await quoteService.get(db, ctx, created.id);
    expect(quote.reproducible).toBe(true);
    expect(BigInt(quote.breakdown.gross)).toBeGreaterThan(0n);
  });

  it("never seeds an organization that only shares the address", async () => {
    const db = await setup();
    await organizations(db, DEMO_ORG.slug);
    await expect(demoOrganization(db, DEMO_ORG)).rejects.toThrow("real organization");
  });
});
