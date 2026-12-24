import { expect, test } from "@playwright/test";
import { inviteAdmin, newOrganization } from "./helpers";

// Boards C25 and C27: from a colleague's page the owner signs them out and hands them the organization.
test("the owner closes a colleague's sessions and hands over the organization", async ({ page, browser }) => {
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

  await page.getByRole("button", { name: "Trasferisci la proprietà" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Per confermare scrivi il nome").fill("Ferri");
  await dialog.getByRole("button", { name: "Trasferisci", exact: true }).click();
  await expect(dialog.getByText("Il nome non corrisponde.")).toBeVisible();
  await dialog.getByLabel("Per confermare scrivi il nome").fill("Ferri Serramenti");
  await dialog.getByRole("button", { name: "Trasferisci", exact: true }).click();
  await expect(dialog).toBeHidden();
  // An admin now: the new owner's role is out of reach, and so is a second transfer.
  await expect(page.getByRole("combobox", { name: "Ruolo" })).toBeDisabled();
  await expect(page.getByRole("combobox", { name: "Ruolo" })).toHaveValue("owner");
  await expect(page.getByRole("button", { name: "Trasferisci la proprietà" })).toHaveCount(0);
});
