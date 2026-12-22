import { configuratorService, modelService } from "@cpq-platform/services";
import { expect, test } from "@playwright/test";
import { boardDb, ownerContext } from "./boards/fixture";
import { newOrganization } from "./helpers";

test("a row that lights up under the pointer opens its page wherever it is clicked", async ({ page }) => {
  test.setTimeout(120_000);
  const db = boardDb();
  const owner = await ownerContext(db, await newOrganization(page, "Righe Prova"));
  const line = await configuratorService.create(db, owner, { name: "Serramenti", sector: null });
  const product = await modelService.createFromPack(db, owner, {
    configuratorId: line.id,
    packId: "serramenti/finestra",
    name: "Finestra",
  });

  await page.goto("/it/app/products");
  const row = page.getByRole("row", { name: /Finestra/ });
  // The row's own menu stays its own.
  await row.getByRole("button").click();
  await expect(page.getByRole("menuitem", { name: "Apri" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/app\/products$/);

  // By its place, as a person clicks: what lies there is the row's link, not the cell.
  const cell = await row.getByRole("cell").nth(1).boundingBox();
  if (!cell) throw new Error("the row has no second cell");
  await page.mouse.click(cell.x + cell.width / 2, cell.y + cell.height / 2);
  await expect(page).toHaveURL(new RegExp(`/app/products/${product.id}`));

  // "Nuovo preventivo" starts a quote from the quotes list as it does from the home.
  await page.goto("/it/app/quotes");
  await page.getByRole("link", { name: "Nuovo preventivo" }).click();
  await expect(page).toHaveURL(/\/app\/configure$/);
});
