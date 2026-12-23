import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

/**
 * Board H8: the widget explains why it does not load, inside a site the organization did not allow and for a
 * product not in its widget. Seeds Valbrina (idempotent), which allows only localhost.
 */
test.beforeAll(() => {
  execFileSync(
    process.execPath,
    [
      "--experimental-transform-types",
      join(import.meta.dirname, "../../../packages/services/scripts/seed-valbrina.ts"),
      "localhost",
    ],
    { env: process.env, stdio: "inherit" },
  );
});

test("a site Valbrina did not allow sees why, not a blank frame", async ({ page, baseURL }) => {
  const app = new URL(baseURL ?? "http://localhost:3000");
  // Another address of this machine stands for a site that is not on Valbrina's list.
  const site = `http://127.0.0.1:${app.port}/altro-sito/finestre`;
  await page.context().grantPermissions(["local-network-access"]);
  await page.route(site, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><body><script src="${app.origin}/widget.js" data-org="valbrina" data-product="finestra"></script>`,
    }),
  );
  await page.goto(site);
  const frame = page.frameLocator("iframe");
  await expect(frame.getByText("Configuratore non disponibile su questo sito")).toBeVisible({ timeout: 60_000 });
  await expect(frame.getByText(/non è tra i domini autorizzati da Valbrina Serramenti/)).toBeVisible();
});

test("a product not in the widget says so and names the company", async ({ page }) => {
  await page.goto("/it/embed/valbrina/non-esiste");
  await expect(page.getByText("Prodotto non disponibile")).toBeVisible();
  await expect(page.getByText("Valbrina Serramenti lo ha ritirato dal configuratore.")).toBeVisible();
});
