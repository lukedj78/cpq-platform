import { expect, test } from "@playwright/test";

test("an address that matches no page shows board Z1 with a 404, in the visitor's language", async ({ page }) => {
  const it = await page.goto("/it/questa-pagina-non-esiste");
  expect(it?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Questa pagina non esiste" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Vai alla home" })).toHaveAttribute("href", "/it/app");

  const en = await page.goto("/en/no/such/page");
  expect(en?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "This page doesn’t exist" })).toBeVisible();
});
