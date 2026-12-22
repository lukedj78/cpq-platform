import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { schema, withTenant } from "@cpq-platform/db";
import { configuratorService, modelService, platformPackService } from "@cpq-platform/services";
import { expect, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { boardDb, ownerContext, seedTeam } from "./boards/fixture";
import { newOrganization } from "./helpers";

const PERGOLA = fileURLToPath(new URL("../../../packages/engine/sectors/json/tende-pergole", import.meta.url));

/** The repository's pergola pack under its own id, as version `version`, changed by `mutate`. */
function pergola(id: string, version: number, mutate?: (files: Record<string, string>) => void) {
  const files: Record<string, string> = {};
  for (const name of readdirSync(PERGOLA)) files[name] = readFileSync(join(PERGOLA, name), "utf8");
  files["pack.json"] = JSON.stringify({
    ...JSON.parse(files["pack.json"] as string),
    id,
    name: `Pergole ${id}`,
    version,
  });
  mutate?.(files);
  return files;
}

test("a tenant takes a newer version of its pack: notice, comparison, a conflict taken from the pack, a new draft, published (D45, D46)", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const db = boardDb();
  const email = await newOrganization(page, "Ferri Tende");
  const owner = await ownerContext(db, email);
  const team = await seedTeam(db, owner);
  const modeler = { ...owner, userId: team.Marco ?? owner.userId, role: "modeler" } as const;
  const op = { userId: owner.userId, role: "platform-owner" } as const;

  // The platform publishes v1 of a pack of its own; the tenant makes a product from it and publishes it,
  // with its own price for the square metre of awning.
  const id = `pergole-upd-${Date.now()}`;
  await platformPackService.upload(db, op, pergola(id, 1), { walks: 30 });
  await platformPackService.publish(db, op, id, 1, { confirmWarnings: true, walks: 30 });
  const line = await configuratorService.create(db, owner, { name: "Tende", sector: null });
  const product = await modelService.createFromPack(db, owner, {
    configuratorId: line.id,
    packId: `${id}/tenda_pergola`,
    name: "Tenda a pergola",
  });
  const draft = await modelService.getDraft(db, owner, product.id);
  const list = draft.document.priceLists[0];
  const rule = list?.rules.find((r) => r.id === "mq_tende");
  if (!list || !rule) throw new Error("the pack's price list has no mq_tende");
  await modelService.applyCommand(db, modeler, product.id, {
    type: "priceRule.update",
    priceList: list.id,
    rule: { ...rule, amount: 5000 },
  });
  await modelService.requestReview(db, modeler, product.id);
  await modelService.approve(db, owner, product.id);
  await modelService.publish(db, modeler, product.id);

  // v2: a wider awning, and a dearer square metre, which the tenant changed too.
  await platformPackService.upload(
    db,
    op,
    pergola(id, 2, (files) => {
      const model = JSON.parse(files["tenda_pergola.model.json"] as string);
      model.attributes.find((a: { id: string }) => a.id === "larghezza").max = 14000;
      files["tenda_pergola.model.json"] = JSON.stringify(model);
      const prices = JSON.parse(files["tenda_pergola.prices.json"] as string);
      prices[0].rules.find((r: { id: string }) => r.id === "mq_tende").amount = 6000;
      files["tenda_pergola.prices.json"] = JSON.stringify(prices);
    }),
    { walks: 30 },
  );
  await platformPackService.publish(db, op, id, 2, { confirmWarnings: true, walks: 30 });

  // D45: the product says so, and changes nothing by itself.
  await page.goto(`/it/app/products/${product.id}`);
  await expect(page.getByText(`Pergole ${id} v2 è disponibile`)).toBeVisible();
  await expect(page.getByText("In conflitto con le tue")).toBeVisible();
  await page.getByRole("link", { name: "Vedi l’aggiornamento" }).first().click();

  // D46: the conflict keeps the tenant's price until they choose; they take the pack's.
  await page.waitForURL(new RegExp(`/app/products/${product.id}/update$`));
  await expect(page.getByText("1 conflitto con le tue modifiche")).toBeVisible();
  await expect(page.getByText("1 modifica del pacchetto")).toBeVisible();
  // In words: the field's name, money as money.
  await expect(page.getByText("Listino · Tenda al m² · importo").first()).toBeVisible();
  await expect(page.getByText("Attributo Larghezza · massimo").first()).toBeVisible();
  const conflict = page.getByRole("radiogroup").first();
  await expect(conflict.getByRole("radio", { name: "Tieni la tua" })).toBeChecked();
  await conflict.getByText("Prendi quella del pacchetto").click();
  await expect(conflict.getByRole("radio", { name: "Prendi quella del pacchetto" })).toBeChecked();
  await page.getByRole("button", { name: "Crea la bozza aggiornata" }).first().click();

  // A new draft, from the pack's channel; the published version stays in use.
  await page.waitForURL(new RegExp(`/app/products/${product.id}$`));
  await expect(page.getByText(/^L’aggiornamento a Pergole .* v2 è nella Bozza #\d+$/)).toBeVisible();
  const updated = await modelService.getDraft(db, owner, product.id);
  expect(updated.commandCount).toBe(2);
  expect(updated.document.priceLists[0]?.rules.find((r) => r.id === "mq_tende")).toMatchObject({ amount: 6000 });
  expect(updated.document.model.attributes.find((a) => a.id === "larghezza")).toMatchObject({ max: 14000 });

  // The update's own page says that this draft is it, and leads to its review.
  await page.goto(`/it/app/products/${product.id}/update`);
  await expect(page.getByText(`La Bozza #${updated.number} è già questo aggiornamento`)).toBeVisible();
  await page.getByRole("link", { name: "Rivedi la bozza" }).click();
  await page.waitForURL(new RegExp(`/app/products/${product.id}/editor`));
  await expect(page.getByText(`Bozza #${updated.number}`, { exact: true })).toBeVisible();
  await page.goto(`/it/app/products/${product.id}`);

  // Reviewed and published as usual: the product now comes from v2, and nothing more is offered.
  await modelService.requestReview(db, modeler, product.id);
  await modelService.approve(db, owner, product.id);
  await modelService.publish(db, modeler, product.id);
  const [row] = await withTenant(db, { organizationId: owner.organizationId }, (tx) =>
    tx.select().from(schema.products).where(eq(schema.products.id, product.id)),
  );
  expect(row?.sourcePack).toBe(`${id}@2`);
  await page.reload();
  await expect(page.getByText(`Pergole ${id} v2 è disponibile`)).toBeHidden();
});
