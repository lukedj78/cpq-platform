import { expect, test } from "@playwright/test";

// The page as the server sends it, before React runs: a submit button pressed then would send the form natively,
// reload the page empty and send no code. It waits, disabled, until the page is ready (CI, 2026-12-25).
test.describe("before the page is ready", () => {
  test.use({ javaScriptEnabled: false });

  test("the sign-in form's button waits", async ({ page }) => {
    await page.goto("/it/sign-in");
    await expect(page.getByRole("button", { name: "Inviami il codice" })).toBeDisabled();
  });
});

test("once ready, the same button sends", async ({ page }) => {
  await page.goto("/it/sign-in");
  await expect(page.getByRole("button", { name: "Inviami il codice" })).toBeEnabled();
});
