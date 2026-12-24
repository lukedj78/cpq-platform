import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

const sizes = { computer: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } } as const;

test("the home shows the engine's example and leads to the legal pages (A1, A3)", async ({ page }) => {
  await page.goto("/it");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Configuratori di prodotto che non sbagliano un prezzo.",
  );
  // A picture of the product, not a control: hidden from who can't see it, and the prices are said to be examples.
  await expect(page.getByTestId("sample-configurator")).toContainText("8.412,00");
  await expect(page.getByTestId("sample-configurator")).toContainText("prezzi di esempio");
  await expect(page.getByRole("button", { name: "Richiedi il preventivo" })).toHaveCount(0);

  await page.getByRole("contentinfo").getByRole("link", { name: "Privacy" }).click();
  await expect(page).toHaveURL(/\/it\/legal\/privacy$/);
  await expect(page.getByText("Questa è una bozza")).toBeVisible();
  await expect(page.locator("meta[name=robots]").first()).toHaveAttribute("content", /noindex/);
  await page.getByRole("radio", { name: "Termini" }).click({ force: true });
  await expect(page).toHaveURL(/\/it\/legal\/terms$/);
});

for (const [name, viewport] of Object.entries(sizes)) {
  test(`the cookie notice says which cookies and stays away once read, on a ${name} (A11)`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/it");
    const notice = page.getByRole("region", { name: "Cookie" });
    await notice.getByRole("button", { name: "Quali sono" }).click();
    const dialog = page.getByRole("dialog", { name: "Cookie che usiamo" });
    await expect(dialog).toContainText("Barra laterale");
    await dialog.getByRole("button", { name: "Chiudi" }).first().click();
    await expect(dialog).toBeHidden();
    await notice.getByRole("button", { name: "Ho capito" }).click();
    await expect(notice).toBeHidden();
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(notice).toBeHidden();
  });
}

test("on a phone the menu holds the site's pages (A1)", async ({ page }) => {
  await page.setViewportSize(sizes.phone);
  await page.addInitScript(() => localStorage.setItem("cookie-notice-read", "1"));
  await page.goto("/it/legal/privacy");
  await page.getByRole("button", { name: "Menu" }).click();
  const menu = page.getByRole("dialog", { name: "Menu del sito" });
  await menu.getByRole("link", { name: "Settori" }).click();
  await expect(page).toHaveURL(/\/it\/?#industries$/);
  await expect(menu).toBeHidden();
});

test("every link of the header and the footer opens a page (A1-A10)", async ({ page, request }) => {
  await page.goto("/it");
  const links = await page
    .locator("header a, footer a")
    .evaluateAll((all) => all.map((a) => (a as HTMLAnchorElement).href));
  for (const url of new Set(links.map((link) => link.split("#")[0] ?? link))) {
    const answer = await request.get(url);
    expect(answer.status(), url).toBe(200);
    // Until the launch no page of the site is for search engines; the sign-in page belongs to the app.
    if (!url.endsWith("/sign-in")) expect(await answer.text(), url).toMatch(/<meta name="robots" content="noindex/);
  }
  await page.goto("/it/product");
  for (const part of new Set(links.filter((link) => link.includes("/product#")).map((link) => link.split("#")[1]))) {
    await expect(page.locator(`#${part}`)).toHaveCount(1);
  }
  expect((await request.get("/it/industries/biciclette")).status()).toBe(404);
});

test("the demo form shows the field to fix and keeps what was written when the email can't leave (A2)", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("cookie-notice-read", "1"));
  await page.goto("/it/demo");
  await page.getByLabel("Nome e cognome").fill("Marta Ferri");
  await page.getByLabel("Email di lavoro").fill("marta@");
  await page.getByLabel("Azienda").fill("Aurora Tende e Pergole");
  await page.getByRole("checkbox", { name: /informativa privacy/ }).click();
  await page.getByRole("button", { name: "Invia la richiesta" }).click();
  await expect(page.getByText("Inserisci un indirizzo email completo.").first()).toBeVisible();
  await expect(page.getByLabel("Email di lavoro")).toBeFocused();

  // No email provider in the tests: the page says it did not leave, and nothing written is lost.
  await page.getByLabel("Email di lavoro").fill("marta.ferri@example.com");
  await page.getByRole("button", { name: "Invia la richiesta" }).click();
  await expect(page.getByText("Quello che hai scritto è ancora qui").first()).toBeVisible();
  await expect(page.getByLabel("Azienda")).toHaveValue("Aurora Tende e Pergole");
});

test("the security page opens the contact form on its subject (A9, A10)", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("cookie-notice-read", "1"));
  await page.goto("/it/trust");
  await page.getByRole("link", { name: "Scrivici sulla sicurezza" }).click();
  await expect(page.getByLabel("Di cosa vuoi parlare?")).toHaveValue("security");
});

test("the live demo is the real widget, and it stops a window too wide (A8)", async ({ page }) => {
  // Valbrina, the made-up company of the demo (idempotent).
  execFileSync(
    process.execPath,
    [
      "--experimental-transform-types",
      join(import.meta.dirname, "../../../packages/services/scripts/seed-valbrina.ts"),
    ],
    { env: process.env, stdio: "inherit" },
  );
  await page.addInitScript(() => localStorage.setItem("cookie-notice-read", "1"));
  await page.goto("/it/demo/widget");
  const widget = page.frameLocator('iframe[title="Configuratore di finestre di Valbrina Serramenti"]');
  await expect(widget.getByText("Due ante").first()).toBeVisible({ timeout: 60_000 });
  await expect(page.locator("iframe")).toHaveCount(1);
  // What the page asks to try: the two-sash window past 2.000 mm, on the third step.
  // Its buttons answer once it offers its tools to this page; before, a click is lost.
  await page.waitForFunction(() => "cpqWidgetAgent" in window, null, { timeout: 60_000 });
  await widget.getByRole("button", { name: "Avanti" }).click();
  await expect(widget.getByText(/Passo 2 di 5/i).first()).toBeVisible();
  await widget.getByRole("button", { name: "Avanti" }).click();
  await expect(widget.getByText(/Passo 3 di 5/i).first()).toBeVisible();
  await widget
    .getByLabel(/Larghezza/)
    .first()
    .fill("2100");
  await expect(widget.getByText("Il massimo è 2.000.").first()).toBeVisible();
  await expect(widget.getByRole("button", { name: "Avanti" })).toBeDisabled();
});
