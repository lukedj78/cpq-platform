// Fetta A end to end (master prompt v2): an organization models a product, has it approved by a
// second person, publishes it, configures it and issues a reproducible PDF quote, for a product
// built by hand and for one from another sector's Industry Pack.
import { expect, test } from "@playwright/test";
import {
  inviteAdmin,
  newConfigurator,
  newOrganization,
  openEditor,
  reviewApprovePublish,
  saveAndQuote,
} from "./helpers";

test("a product built in the studio goes from model to quote", async ({ page, browser }) => {
  await newOrganization(page, "Aurora");
  await newConfigurator(page, "Porte", "");
  await page.goto("/it/app/products");
  await page.getByRole("button", { name: "Nuovo prodotto" }).click();
  await page.getByLabel("Nome").fill("Porta sezionale industriale");
  await page.getByRole("button", { name: "Crea la bozza" }).click();
  await page.waitForURL(/products\/[^/]+$/);
  const productUrl = page.url();
  await openEditor(page, productUrl);
  // Each studio tab has its own "Aggiungi": always click the one in the panel on screen.
  const add = (tab: string) => page.getByRole("tabpanel", { name: tab }).getByRole("button", { name: "Aggiungi" });

  // Attributes
  // The page has just loaded: its buttons answer once it is alive.
  // A click that opened the form while the form took over a second to show is not repeated: its backdrop would take it.
  await expect(async () => {
    if ((await page.locator("[data-slot=dialog-backdrop]").count()) === 0)
      await add("Attributi").click({ timeout: 1000 });
    await expect(page.getByRole("dialog")).toBeVisible({ timeout: 1000 });
  }).toPass();
  await page.getByLabel("Nome").fill("Manto");
  await page.getByLabel("Opzioni").fill("Acciaio\nCoibentato");
  await page.getByRole("button", { name: "Salva" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await add("Attributi").click();
  await page.getByLabel("Nome").fill("Larghezza");
  await page.getByLabel("Tipo").selectOption("quantity");
  await page.getByLabel("Minimo").fill("1000");
  await page.getByLabel("Massimo").fill("8000");
  await page.getByRole("button", { name: "Salva" }).click();
  await expect(page.getByText("● Nessun problema")).toBeVisible();

  // A constraint: steel up to 6 m
  await page.getByRole("tab", { name: "Vincoli" }).click();
  await add("Vincoli").click();
  await page.getByLabel("Nome").fill("Acciaio fino a 6 metri");
  const constraint = page.getByRole("dialog");
  await constraint.getByRole("button", { name: "Aggiungi condizione" }).first().click();
  await constraint.getByRole("checkbox").first().click();
  await constraint.getByRole("button", { name: "Aggiungi condizione" }).nth(1).click();
  await constraint.locator('select[id^="cond-attr-"]').nth(1).selectOption("larghezza");
  await constraint.locator('select[id^="cond-op-"]').nth(1).selectOption("<=");
  await constraint.locator('input[id^="cond-value-"]').fill("6000");
  await page.getByLabel("Messaggio").fill("Il manto in acciaio arriva a 6 metri");
  await constraint.getByRole("button", { name: "Crea il vincolo" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Price list: base + per metre
  await page.goto(`${productUrl}?tab=pricing`);
  await page.getByRole("button", { name: "Nuovo listino" }).click();
  await add("Prezzi").click();
  await page.getByLabel("Nome").fill("Base porta");
  await page.getByLabel("Importo").fill("1.200,00");
  await page.getByRole("dialog").getByRole("button", { name: "Salva" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await add("Prezzi").click();
  await page.getByLabel("Nome").fill("Larghezza al metro");
  await page.getByLabel("Tipo").selectOption("perUnit");
  await page.getByLabel("Importo").fill("150");
  await page.getByLabel("Ogni").fill("1000");
  await page.getByRole("dialog").getByRole("button", { name: "Salva" }).click();
  await expect(page.getByText("Larghezza al metro")).toBeVisible();

  // Test Studio
  await page.getByRole("tab", { name: "Test" }).click();
  const addCase = async (name: string, manto: string, larghezza: number, status: string, gross?: string) => {
    await add("Test").click();
    const d = page.getByRole("dialog");
    await d.getByLabel("Nome del caso").fill(name);
    await d.getByLabel("Manto").selectOption(manto);
    await d.getByRole("textbox", { name: "Larghezza" }).fill(String(larghezza));
    await d.getByLabel("Esito atteso").selectOption(status);
    if (gross) await d.getByLabel("Totale lordo atteso").fill(gross);
    await d.getByRole("button", { name: "Salva" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  };
  await addCase("Acciaio a 7 metri", "acciaio", 7000, "invalid");
  await addCase("Coibentato a 4 metri", "coibentato", 4000, "valid", "2196,00");
  await page.getByRole("button", { name: "Esegui i test" }).click();
  await expect(page.getByText("Passa", { exact: true })).toHaveCount(2);

  const admin = await inviteAdmin(browser, page);
  await reviewApprovePublish(page, admin, productUrl);

  // The commerciale's view: allowed values, reasons, price
  await page.goto("/it/app/configure");
  await page.locator("main").getByRole("link", { name: "Configura" }).first().click();
  await page.waitForURL(/configure\/.+/);
  await page.getByRole("radio", { name: "Acciaio" }).click();
  await page.getByRole("textbox", { name: /Larghezza/ }).fill("7000");
  await expect(page.getByText(/limitato da/)).toBeVisible();
  await page.getByRole("textbox", { name: /Larghezza/ }).fill("4000");
  await page.getByRole("radio", { name: /^Coibentato/ }).click();
  // The configurator shows the list price before VAT; the quote shows the total.
  await expect(
    page
      .getByRole("complementary")
      .getByText(/1\.?800,00/)
      .first(),
  ).toBeVisible();

  await saveAndQuote(page, "Capannone Rossi", /2\.?196,00/);
});

test("a product from another sector's Industry Pack goes from model to quote", async ({ page, browser }) => {
  await newOrganization(page, "Serramenti Bianchi");
  await newConfigurator(page, "Finestre", "serramenti");
  await page.goto("/it/app/products");
  await page.getByRole("button", { name: "Nuovo prodotto" }).click();
  // A configurator with a pack starts its products from the pack's first template (D21).
  await expect(page.getByRole("radio", { name: /Da un template del pacchetto/ })).toBeChecked();
  await page.getByRole("button", { name: "Crea la bozza" }).click();
  await page.waitForURL(/products\/[^/]+$/);
  const productUrl = page.url();
  await openEditor(page, productUrl);
  await expect(page.getByText("● Nessun problema")).toBeVisible();

  const admin = await inviteAdmin(browser, page);
  await reviewApprovePublish(page, admin, productUrl);

  // D1: the row's ⋯ opens a menu of the product's actions; it does not leave the list by itself.
  await page.goto("/it/app/products");
  await page.getByRole("button", { name: /^Altre azioni per / }).click();
  await expect(page.getByRole("menuitem", { name: "Configura" })).toBeVisible();
  await expect(page).toHaveURL(/\/app\/products$/);
  await page.getByRole("menuitem", { name: "Apri", exact: true }).click();
  await page.waitForURL(/products\/[^/]+$/);

  await page.goto("/it/app/configure");
  await page.locator("main").getByRole("link", { name: "Configura" }).first().click();
  await page.waitForURL(/configure\/.+/);
  // The pack's steps (modules without a toggle): Tipologia, Materiale, Misure, …
  await page.getByRole("radio", { name: /^Due ante/ }).click();
  await page.getByRole("button", { name: "Avanti" }).click();
  await page.getByRole("radio", { name: "PVC", exact: true }).click();
  await page.getByRole("button", { name: "Avanti" }).click();
  await page.getByRole("textbox", { name: /Larghezza/ }).fill("1400");
  await page.getByRole("textbox", { name: /Altezza/ }).fill("1600");
  await expect(page.getByRole("button", { name: "Aggiungi al preventivo" })).toBeEnabled();
  await expect(
    page
      .getByRole("complementary")
      .getByText(/610,40/)
      .first(),
  ).toBeVisible();

  await saveAndQuote(page, "Villa Bianchi", /744,69/);
});
