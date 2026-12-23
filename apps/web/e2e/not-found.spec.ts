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

test("no other site may frame a page of the app, and every answer is read as the type it says", async ({ request }) => {
  const page = await request.get("/it/sign-in");
  expect(page.headers()["content-security-policy"]).toBe("frame-ancestors 'self'");
  expect(page.headers()["x-content-type-options"]).toBe("nosniff");
  expect(page.headers()["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect((await request.get("/api/v1/openapi.json")).headers()["x-content-type-options"]).toBe("nosniff");
});
