import { expect, test } from "@playwright/test";
import { signIn, skipPasskey, uniqueEmail } from "./helpers";

test("a new organization starts its first configurator from an industry pack (B5, B11)", async ({ page }) => {
  await signIn(page, uniqueEmail("owner"));
  await page.waitForURL(/onboarding/);
  await page.getByLabel("Nome dell'azienda").fill("Aurora Tende e Pergole");
  await page.getByLabel("Indirizzo").fill(`e2e-${Date.now()}`);
  await page.getByRole("button", { name: "Continua" }).click();

  // B11: the pack the company's name points to is chosen first.
  await page.waitForURL(/onboarding\/pack/);
  await expect(page.getByRole("heading", { name: "Cosa vendi?" })).toBeVisible();
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(1);
  await expect(page.getByRole("radiogroup").locator("label").first()).toContainText("Tende e pergole");
  await expect(page.getByText("Nessun pacchetto")).toBeVisible();
  await page.getByRole("button", { name: "Continua" }).click();
  await skipPasskey(page);

  // Its configurator is there, named after the pack, and the choice is not offered again.
  await page.waitForURL(/\/it\/app\/configurators$/);
  await expect(page.getByText("Tende e pergole").first()).toBeVisible();
  await page.goto("/it/onboarding/pack");
  await page.waitForURL(/\/it\/app\/configurators$/);
});
