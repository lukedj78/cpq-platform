import { expect, test } from "@playwright/test";
import { inviteAdmin, newOrganization } from "./helpers";

// Board C25: from a colleague's page the owner signs them out.
test("the owner closes a colleague's sessions", async ({ page, browser }) => {
  await newOrganization(page, "Ferri Serramenti");
  const admin = await inviteAdmin(browser, page);
  await page.goto("/it/app/settings/members");
  await page.getByRole("button", { name: /Altre azioni per Anna Verdi/ }).click();
  await page.getByRole("menuitem", { name: "Apri la scheda" }).click();
  await expect(page.getByRole("heading", { name: "Anna Verdi" })).toBeVisible();

  await page.getByRole("button", { name: "Chiudi tutte le sessioni" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Sessioni chiuse." })).toBeVisible();
  await admin.goto("/it/app");
  await admin.waitForURL(/sign-in/);
});
