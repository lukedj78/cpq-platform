import { expect, test } from "@playwright/test";
import { newOrganization } from "./helpers";

test("an owner makes an API key, sees it once, the API accepts it, then revokes it (C5, F6.1)", async ({
  page,
  request,
}) => {
  await newOrganization(page, "Aurora Tende e Pergole");
  await page.goto("/it/app/settings/api-keys");
  await expect(page.getByText("Nessuna chiave, per ora")).toBeVisible();

  await page.getByRole("button", { name: "Nuova chiave" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nome").fill("Gestionale");
  await dialog.getByLabel("quotes:read").check();
  await dialog.getByRole("button", { name: "Crea la chiave" }).click();

  const shown = page.getByRole("dialog", { name: "Chiave «Gestionale» creata" });
  await expect(shown).toBeVisible();
  const key = (await shown.getByText(/^cpq_live_/).innerText()).trim();
  expect(key).toMatch(/^cpq_live_[0-9A-Za-z]{43}$/);
  await shown.getByRole("button", { name: "L’ho copiata" }).click();

  // The list shows its first characters only, and the key works on the API.
  await expect(page.getByRole("cell", { name: `${key.slice(0, 13)}…` })).toBeVisible();
  await expect(page.getByText(key)).toHaveCount(0);
  const ok = await request.get("/api/v1/products", { headers: { authorization: `Bearer ${key}` } });
  expect(ok.status()).toBe(200);

  await page.getByRole("button", { name: "Altre azioni per Gestionale" }).click();
  await page.getByRole("menuitem", { name: "Revoca" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Revoca" }).click();
  await expect(page.getByText("Nessuna chiave, per ora")).toBeVisible();
  const refused = await request.get("/api/v1/products", { headers: { authorization: `Bearer ${key}` } });
  expect(refused.status()).toBe(401);
});
