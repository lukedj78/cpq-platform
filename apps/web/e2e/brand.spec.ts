import { expect, test } from "@playwright/test";
import { newOrganization } from "./helpers";

test("an owner sets the brand: a primary colour that can't carry white text is refused, then saved (C38)", async ({
  page,
}) => {
  await newOrganization(page, "Aurora Tende e Pergole");
  await page.goto("/it/app/settings/brand");
  await expect(page.getByRole("heading", { name: "Marchio", level: 2 })).toBeVisible();

  const primary = page.getByLabel("Colore principale", { exact: true }).first();
  await primary.fill("#9BC4AE");
  await page.getByRole("button", { name: "Salva e pubblica" }).first().click();
  await expect(page.getByText(/Contrasto 1,9:1 con il testo bianco/).first()).toBeVisible();

  await primary.fill("#2F6B4F");
  await page.getByRole("button", { name: "Salva e pubblica" }).first().click();
  await expect(page.getByText("Marchio pubblicato").first()).toBeVisible();

  // A logo that isn't the picture it says it is never reaches the file store.
  await page.locator("input[type=file]").setInputFiles({
    name: "logo.png",
    mimeType: "image/png",
    buffer: Buffer.from("not a picture"),
  });
  await expect(page.getByText("Serve un'immagine SVG, PNG o WebP.").first()).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Colore principale", { exact: true }).first()).toHaveValue("#2f6b4f");

  // The whole app now wears it: its colour on the actions and the active menu item (F2.13).
  await page.goto("/it/app");
  const scope = page.locator('[data-slot="brand-scope"][data-branded]').first();
  await expect(scope).toHaveCSS("--primary", "#2f6b4f");
  await expect(page.getByRole("link", { name: /Configuratori/ }).first()).toBeVisible();
});
