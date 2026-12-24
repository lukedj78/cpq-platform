import { expect, test } from "@playwright/test";
import { newOrganization } from "./helpers";

// Board C9: the organization's data are saved, the frame wears the new name, a wrong VAT number is explained.
test("the owner changes the organization's data", async ({ page }) => {
  await newOrganization(page, "Ferri Serramenti");
  await page.goto("/it/app/settings");
  await page.getByRole("textbox", { name: "Partita IVA" }).fill("123");
  await page.getByRole("button", { name: "Salva" }).click();
  await expect(page.getByText("La partita IVA non è valida").first()).toBeVisible();
  await page.getByRole("textbox", { name: "Partita IVA" }).fill("IT01234567897");
  await page.getByRole("textbox", { name: "Ragione sociale" }).fill("Ferri Infissi");
  const address = `ferri-${Date.now()}`;
  await page.getByRole("textbox", { name: "Indirizzo dell’organizzazione" }).fill(address);
  await page.getByRole("combobox", { name: "IVA sui preventivi" }).selectOption("1000");
  await page.getByRole("button", { name: "Salva" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Dati salvati." })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Indirizzo dell’organizzazione" })).toHaveValue(address);
  await expect(page.getByRole("combobox", { name: "IVA sui preventivi" })).toHaveValue("1000");
  await expect(page.getByText("Ferri Infissi").first()).toBeVisible();
});
