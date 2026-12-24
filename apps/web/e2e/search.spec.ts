import { configuratorService, modelService } from "@cpq-platform/services";
import { expect, test } from "@playwright/test";
import { calledOf } from "../lib/model/names";
import { boardDb, ownerContext } from "./boards/fixture";
import { newOrganization } from "./helpers";

// Boards C23, C24 and C31: from the keyboard one finds a product, opens its editor and changes it.
test("the palette finds a product, and the keys work where they say", async ({ page }) => {
  const email = await newOrganization(page, "Serramenti Aurora");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const line = await configuratorService.create(db, ctx, { name: "Finestre", sector: null });
  const product = await modelService.createFromPack(db, ctx, {
    configuratorId: line.id,
    packId: "serramenti/finestra",
  });
  const name = (await modelService.listProducts(db, ctx))[0]?.name ?? "";
  await page.goto("/it/app");

  // «?» lists the keys, and closes with its button.
  const keys = page.getByRole("dialog", { name: "Scorciatoie da tastiera" });
  // The first press may come before the page listens.
  await expect(async () => {
    await page.keyboard.press("?");
    await expect(keys.getByText("Valida la bozza")).toBeVisible({ timeout: 1000 });
  }).toPass();
  await keys.getByRole("button", { name: "Chiudi" }).last().click();
  await expect(keys).toBeHidden();

  // Without words the palette goes to a section; with some it finds the product and what to do with it.
  await page.getByRole("button", { name: /Cerca o esegui un comando/ }).click();
  const palette = page.getByRole("dialog", { name: "Palette dei comandi" });
  await expect(palette.getByRole("option", { name: /^Listini/ })).toBeVisible();
  await page.keyboard.type("nessuna cosa così");
  await expect(palette.getByText("Nessun risultato per «nessuna cosa così».")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(palette).toBeHidden();
  await page.keyboard.press("Control+k");
  await palette.getByRole("combobox").fill(name);
  await expect(palette.getByRole("option", { name: new RegExp(`^${name}`) })).toBeVisible();
  await palette.getByRole("option", { name: /^Apri l’editor/ }).click();
  await page.waitForURL(new RegExp(`/products/${product.id}/editor`));

  // In the editor N starts an attribute, and ⌘Z takes back the last change.
  await expect(page.locator("[data-slot=flow-node]").first()).toBeVisible();
  await page.keyboard.press("n");
  const form = page.getByRole("dialog");
  await expect(form).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(form).toBeHidden();
  const { model } = (await modelService.getDraft(db, ctx, product.id)).document;
  const rule = model.rules[0];
  if (!rule) throw new Error("the pack has no rule");
  await modelService.applyCommand(db, ctx, product.id, { type: "rule.remove", id: rule.id });
  await page.reload();
  const outlined = page
    .getByRole("complementary", { name: "Elementi" })
    .getByRole("button", { name: calledOf(rule), exact: true });
  await expect(page.locator(".react-flow__minimap-node").first()).toBeAttached();
  await expect(outlined).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await expect(outlined).toBeVisible();

  // The search page keeps its words in the address, and a rule opens in its builder.
  await page.goto(`/it/app/search?q=${encodeURIComponent(name)}`);
  await page.getByRole("radio", { name: /^Regole/ }).click();
  await page.waitForURL(/view=rules/);
  await page
    .getByRole("listitem")
    .filter({ has: page.locator("[data-slot=item-title]") })
    .first()
    .click();
  await page.waitForURL(/\/(rules|constraints)\//);
});
