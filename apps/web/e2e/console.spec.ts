import { schema } from "@cpq-platform/db";
import { expect, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { boardDb } from "./boards/fixture";
import { newOrganization, signIn, uniqueEmail } from "./helpers";

test("an operator invites another, and the register says so and exports (P8, P10)", async ({ page }) => {
  const email = uniqueEmail("operator");
  await signIn(page, email);
  await page.waitForURL(/onboarding/);
  await boardDb().update(schema.user).set({ role: "platform-owner" }).where(eq(schema.user.email, email));

  await page.goto("/it/platform/operators");
  await page.getByRole("button", { name: "Invita operatore" }).click();
  const invited = uniqueEmail("collega");
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Email").fill(invited);
  await dialog.getByRole("button", { name: "Invita", exact: true }).click();
  await expect(dialog.getByText("ora può entrare nella console")).toBeVisible();
  await dialog.getByRole("button", { name: "Fatto" }).click();
  await expect(page.getByRole("row").filter({ hasText: invited })).toContainText("Supporto");

  await page.goto("/it/platform/audit");
  await expect(page.getByRole("row").filter({ hasText: invited })).toContainText("operator.invite");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Esporta" }).click();
  expect((await download).suggestedFilename()).toMatch(/^platform-audit-.*\.csv$/);

  await page.goto("/it/platform/email");
  await expect(page.getByRole("heading", { name: "Email inviate" })).toBeVisible();
});

test("what the console saves for eve holds for the organizations: own keys off, then on again (P24, C14)", async ({
  page,
}) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  await db.update(schema.user).set({ role: "platform-owner" }).where(eq(schema.user.email, email));
  const own = page.getByRole("switch", { name: "Usa una chiave della mia organizzazione" });
  const allowed = page.getByRole("switch", { name: "I tenant possono usare la propria chiave" });
  const save = page.getByRole("button", { name: "Salva" }).first();
  try {
    await page.goto("/it/platform/settings/ai");
    await allowed.click();
    await page.getByLabel("Budget mensile predefinito per tenant").selectOption({ label: "200 $" });
    await save.click();
    await expect(page.getByText("Impostazioni salvate")).toBeVisible();
    await page.reload();
    await expect(allowed).not.toBeChecked();
    await expect(page.getByLabel("Budget mensile predefinito per tenant")).toHaveValue("200");

    await page.goto("/it/app/settings/ai");
    await expect(own).toBeDisabled();
    await expect(page.getByText(/ha spento le chiavi delle organizzazioni/).first()).toBeVisible();

    await page.goto("/it/platform/settings/ai");
    await allowed.click();
    await save.click();
    await expect(page.getByText("Impostazioni salvate")).toBeVisible();
    await page.goto("/it/app/settings/ai");
    await expect(own).toBeEnabled();
  } finally {
    // The settings are the whole platform's: back to the defaults for the tests after this one.
    await db.update(schema.platformSettings).set({ values: {} }).where(eq(schema.platformSettings.section, "ai"));
  }
});
