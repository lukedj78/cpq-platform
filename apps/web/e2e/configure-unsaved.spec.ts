import { configuratorService, modelService } from "@cpq-platform/services";
import { expect, type Page, test } from "@playwright/test";
import { boardDb, ownerContext, seedTeam } from "./boards/fixture";
import { newOrganization } from "./helpers";

// The choices, not the 3D: a CI machine keeps up.
test.use({ launchOptions: { args: ["--disable-3d-apis"] } });

/** Reloads, staying on the page when the browser asks; whether it asked. */
async function asksOnReload(page: Page) {
  let asked = false;
  page.once("dialog", async (d) => {
    asked = d.type() === "beforeunload";
    await d.dismiss();
  });
  await page.reload({ timeout: 15_000 }).catch(() => {});
  page.removeAllListeners("dialog");
  return asked;
}

test("reloading with choices not saved asks first, and not once they are saved", async ({ page }) => {
  test.setTimeout(120_000);
  const db = boardDb();
  const owner = await ownerContext(db, await newOrganization(page, "Serramenti Neri"));
  const team = await seedTeam(db, owner);
  const modeler = { ...owner, userId: team.Marco ?? owner.userId, role: "modeler" } as const;
  const line = await configuratorService.create(db, owner, { name: "Finestre", sector: null });
  const product = await modelService.createFromPack(db, owner, {
    configuratorId: line.id,
    packId: "serramenti/finestra",
    name: "Finestra",
  });
  await modelService.requestReview(db, modeler, product.id);
  await modelService.approve(db, owner, product.id);
  await modelService.publish(db, modeler, product.id);

  await page.goto(`/it/app/configure/${product.id}`);
  const fixed = page.getByRole("radio", { name: /^Fisso/ });
  await expect(fixed).toBeVisible();
  // Nothing chosen, nothing to lose.
  expect(await asksOnReload(page)).toBe(false);

  await fixed.click();
  await expect(fixed).toBeChecked();
  expect(await asksOnReload(page)).toBe(true);
  await expect(fixed).toBeChecked();

  await page.getByRole("button", { name: "Salva configurazione" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Salva", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/configurations\/.+/);
  await expect(fixed).toBeChecked();
  expect(await asksOnReload(page)).toBe(false);

  // Changed and saved again: the same choices, in the database's own order.
  await page.getByRole("radio", { name: /^Due ante/ }).click();
  await expect(page.getByText(/modifiche non salvate/)).toBeVisible();
  await page.getByRole("button", { name: "Salva configurazione" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Salva", exact: true }).click();
  await expect(page.getByText(/modifiche non salvate/)).toBeHidden();
  expect(await asksOnReload(page)).toBe(false);
});
