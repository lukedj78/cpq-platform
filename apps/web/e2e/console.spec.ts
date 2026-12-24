import { schema } from "@cpq-platform/db";
import { expect, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { boardDb } from "./boards/fixture";
import { signIn, uniqueEmail } from "./helpers";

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
