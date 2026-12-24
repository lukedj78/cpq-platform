import { expect, test } from "@playwright/test";
import { newOrganization } from "./helpers";

const key = `sk-ant-api03-${"e2e".repeat(14)}Q7xZ`;

test("an owner saves the organization's own Anthropic key: only its last four characters come back (C14)", async ({
  page,
}) => {
  await newOrganization(page, "Aurora Tende e Pergole");
  await page.goto("/it/app/settings/ai");
  await expect(page.getByRole("heading", { name: "AI", level: 2 })).toBeVisible();
  const field = page.getByLabel("Chiave del provider").first();

  await page.getByRole("switch", { name: "Usa una chiave della mia organizzazione" }).click();
  await expect(page.getByLabel("Provider", { exact: true }).first()).toHaveValue("anthropic");
  await page.getByRole("button", { name: "Salva" }).first().click();
  await expect(page.getByText("Scrivi la chiave della tua organizzazione.").first()).toBeVisible();

  await field.fill("sk-proj-123");
  await page.getByRole("button", { name: "Salva" }).first().click();
  await expect(page.getByText(/Non sembra una chiave Anthropic/).first()).toBeVisible();

  await field.fill(key);
  await page.getByRole("button", { name: "Salva" }).first().click();
  await expect(page.getByText("Impostazioni salvate.").first()).toBeVisible();
  await expect(field).toHaveValue("");
  await expect(page.getByText(/termina con Q7xZ/).first()).toBeVisible();

  // After a reload the page holds no key: the field is empty, its hint names the last four characters.
  await page.reload();
  await expect(page.getByLabel("Chiave del provider").first()).toHaveValue("");
  await expect(page.getByLabel("Chiave del provider").first()).toHaveAttribute("placeholder", "sk-ant-…Q7xZ");
  expect(await page.content()).not.toContain(key.slice(0, 30));

  // The activity register says it happened, without the key.
  await page.goto("/it/app/settings/audit");
  await expect(page.getByText("ha salvato la chiave del fornitore AI").first()).toBeVisible();

  // Turned off and saved: the key is gone.
  await page.goto("/it/app/settings/ai");
  await page.getByRole("switch", { name: "Usa una chiave della mia organizzazione" }).click();
  await page.getByRole("button", { name: "Salva" }).first().click();
  await expect(page.getByText("Impostazioni salvate.").first()).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Provider", { exact: true }).first()).toHaveValue("platform");
  await expect(page.getByLabel("Chiave del provider").first()).toHaveAttribute("placeholder", "sk-ant-…");
});
