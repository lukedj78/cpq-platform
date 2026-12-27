import { readFile } from "node:fs/promises";
import { configuratorService, modelService } from "@cpq-platform/services";
import { expect, test } from "@playwright/test";
import { boardDb, ownerContext } from "./boards/fixture";
import { newOrganization, trail } from "./helpers";

// Failed once on CI and never here (2026-12-27): the next time the log says what the page did.
let told: ReturnType<typeof trail>;
test.beforeEach(({ page }) => {
  told = trail(page);
});
// biome-ignore lint/correctness/noEmptyPattern: Playwright wants the fixtures first, even none
test.afterEach(({}, info) => told(info));

// Board D33: a model goes out as a file, and the file, changed, comes back as a draft through the engine's checks.
test("a model is exported, changed by hand and imported again", async ({ page }) => {
  const email = await newOrganization(page, "Serramenti Aurora");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const line = await configuratorService.create(db, ctx, { name: "Finestre", sector: null });
  const product = await modelService.createFromPack(db, ctx, {
    configuratorId: line.id,
    packId: "serramenti/finestra",
  });
  const dialog = page.getByRole("dialog");
  await page.goto(`/it/app/products/${product.id}/settings`);
  await page.getByRole("link", { name: "Modello JSON" }).first().click();
  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Scarica il file" }).click();
  const text = await readFile(await (await download).path(), "utf8");
  const file = JSON.parse(text);

  const choose = (name: string, content: string) =>
    dialog.locator("input[type=file]").setInputFiles({
      name,
      mimeType: "application/json",
      buffer: Buffer.from(content),
    });
  // The pack's own draft has changes: the file goes into a product still empty.
  const copy = await modelService.createProduct(db, ctx, { configuratorId: line.id, key: "copia", name: "Copia" });
  await page.goto(`/it/app/products/${product.id}?model=import`);
  await expect(dialog.getByText("C’è già una bozza aperta")).toBeVisible();
  await page.goto(`/it/app/products/${copy.id}?model=import`);
  await choose("rotto.model.json", "{ non è json");
  await expect(dialog.getByText("«rotto.model.json» non è un file JSON leggibile.")).toBeVisible();
  file.model.attributes[0].label = "Cambiata a mano";
  await choose("finestra.model.json", JSON.stringify(file, null, 2));
  await dialog.getByRole("button", { name: "Crea la bozza" }).click();
  await expect(dialog).toBeHidden();
  await expect
    .poll(async () => JSON.stringify(await modelService.getDraft(db, ctx, copy.id)))
    .toContain("Cambiata a mano");
});
