import { parseDrawing } from "@cpq-platform/engine";
import { configuratorService, modelService } from "@cpq-platform/services";
import { expect, type Page, test } from "@playwright/test";
import { boardDb, ownerContext } from "./boards/fixture";
import { newOrganization } from "./helpers";

/** A pergola of the Tende e pergole pack, as a draft whose drawing schema was taken away. */
async function pergola(page: Page) {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const line = await configuratorService.create(db, ctx, { name: "Pergole", sector: null });
  const product = await modelService.createFromPack(db, ctx, {
    configuratorId: line.id,
    packId: "tende-pergole/pb_300",
  });
  await modelService.applyCommand(db, ctx, product.id, { type: "drawing.set", drawing: null });
  return { id: product.id, db, ctx };
}
const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
};

test("a drawing schema: started, written, seen while it is written, saved (D20)", async ({ page }) => {
  const { id, db, ctx } = await pergola(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/it/app/products/${id}`);
  await page.getByRole("tab", { name: "Disegno" }).click();
  await expect(page).toHaveURL(new RegExp(`/products/${id}/drawing$`));
  await expect(page.getByText("Il prodotto non ha ancora un disegno")).toBeVisible();
  await shot(page, "drawing-empty");

  // It starts from the outline, with the model's own measures.
  await page.getByRole("button", { name: "Crea la pianta" }).click();
  const schema = page.getByLabel("Schema del disegno");
  await expect(schema).toHaveValue(/^view plan larghezza × profondita \{/);
  const sheet = page.locator("[data-slot=drawing-sheet]");
  await expect(sheet.locator("[data-item='0'] rect")).toHaveCount(1);

  // A line written by hand is drawn at once; the line under the caret stands out.
  await schema.fill(
    `view plan larghezza × profondita scale 1:50 {
  rect larghezza × profondita
  line 150, 350 to larghezza - 150, 350 muted "lamelle" repeat every 350
  rect 150 × 150 at corners solid
  if montante_centrale: rect 150 × 150 at mid(bottom) accent "montante centrale"
  dimension larghezza, profondita
}`,
  );
  await page.getByLabel("Larghezza").fill("4000");
  await page.getByLabel("Profondità").fill("3500");
  await page.getByLabel("Montante centrale").selectOption({ label: "Sì" });
  await expect(sheet.getByText("4.000 mm")).toBeVisible();
  await expect(sheet.getByText("3.500 mm")).toBeVisible();
  await expect(sheet.getByText("lamelle 10 × 350 mm")).toBeVisible();
  await expect(sheet.getByText("montante centrale")).toBeVisible();
  await expect(sheet.locator("[data-item='2']")).toHaveCount(4);
  await sheet.locator("[data-item='2']").first().click();
  expect(await schema.evaluate((el: HTMLTextAreaElement) => el.value.slice(el.selectionStart, el.selectionEnd))).toBe(
    "rect 150 × 150 at corners solid",
  );
  await expect(sheet.locator("[data-active]")).toHaveCount(4);
  await shot(page, "drawing");

  // Something wrong is said where it is, and the last good drawing stays.
  const good = await schema.inputValue();
  await schema.fill(good.replace("dimension larghezza", "dimension larghezzo"));
  await expect(page.getByText("«larghezzo» non è un attributo né una formula del modello.")).toBeVisible();
  await expect(page.getByText("ultimo disegno valido").filter({ visible: true })).toBeVisible();
  const save = page.getByRole("button", { name: "Salva", exact: true });
  await expect(save).toBeDisabled();
  await shot(page, "drawing-wrong");
  await page.getByRole("button", { name: "larghezza", exact: true }).click();
  await expect(schema).toHaveValue(good);

  // A shape from the list goes on a line of its own, and the other view is a press away.
  await page.getByRole("button", { name: "Inserisci" }).click();
  await page.getByRole("option", { name: /^Cerchio/ }).click();
  await expect(schema).toHaveValue(/\n {2}circle 100 at center\n/);
  await page
    .getByRole("button", { name: "Prospetto" })
    .or(page.getByRole("radio", { name: "Prospetto" }))
    .click();
  await page.getByRole("button", { name: "Crea il prospetto" }).click();
  await expect(schema).toHaveValue(/\}\n\nview elevation /);
  await expect(sheet).toBeVisible();

  await save.click();
  await expect(page.getByText("Modifiche da salvare")).toHaveCount(0);
  await expect(save).toBeDisabled();
  const { model } = (await modelService.getDraft(db, ctx, id)).document;
  expect(model.drawing?.views.map((v) => [v.kind, v.items.length])).toEqual([
    ["plan", 6],
    ["elevation", 2],
  ]);
  const text = await schema.inputValue();
  await page.reload();
  await expect(schema).toHaveValue(text);
});

test("on a phone the drawing comes first, its schema under it (D20)", async ({ page }) => {
  const { id } = await pergola(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/it/app/products/${id}/drawing`);
  await page.getByRole("button", { name: "Crea la pianta" }).click();
  await expect(page.locator("[data-slot=drawing-sheet]")).toBeVisible();
  const wide = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(wide).toBeLessThanOrEqual(390);
  await shot(page, "drawing-phone");
});

test("the configurator draws the product from its schema, following every choice (G2)", async ({ page }) => {
  // The 3D it opens on is slow to start without a graphics card.
  test.slow();
  const { id, db, ctx } = await pergola(page);
  const read = parseDrawing(`view plan larghezza × profondita {
  rect larghezza × profondita
  if montante_centrale: circle 200 at center accent
  dimension larghezza, profondita
}

view elevation larghezza × 2500 {
  rect larghezza × 2500
  dimension down 2500
}`);
  if (!read.ok) throw new Error(read.problem);
  await modelService.applyCommand(db, ctx, id, { type: "drawing.set", drawing: read.drawing });
  await modelService.requestReview(db, ctx, id);
  await modelService.approve(db, ctx, id, { own: true });
  await modelService.publish(db, ctx, id);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/it/app/configure/${id}`);
  await page.getByRole("radio", { name: "Pianta" }).click();
  const sheet = page.locator("[data-slot=drawing-sheet]");
  await page
    .getByLabel(/^Larghezza/)
    .first()
    .fill("4200");
  await page
    .getByLabel(/^Larghezza/)
    .first()
    .blur();
  await expect(sheet.getByText("4.200 mm")).toBeVisible();
  await shot(page, "drawing-configure");
});

test("a product from a pack comes with its drawing: the window's elevation, the pergola's plan (D20)", async ({
  page,
}) => {
  const email = await newOrganization(page, "Aurora Infissi");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const line = await configuratorService.create(db, ctx, { name: "Catalogo", sector: null });
  const create = (packId: string) => modelService.createFromPack(db, ctx, { configuratorId: line.id, packId });
  const finestra = await create("serramenti/finestra");
  const pergola = await create("tende-pergole/tenda_pergola");
  await page.setViewportSize({ width: 1440, height: 900 });
  const sheet = page.locator("[data-slot=drawing-sheet]");
  await page.goto(`/it/app/products/${finestra.id}/drawing`);
  await expect(page.getByLabel("Schema del disegno")).toHaveValue(/^view elevation larghezza × altezza scale 1:20 \{/);
  await expect(sheet.locator("[data-item]").first()).toBeVisible();
  await shot(page, "drawing-pack-window");
  await page.goto(`/it/app/products/${pergola.id}/drawing`);
  await expect(page.getByLabel("Schema del disegno")).toHaveValue(/^view plan larghezza × sporgenza scale 1:50 \{/);
  await expect(sheet.getByText(/^lamelle \d+ × 160 mm$/)).toBeVisible();
  await shot(page, "drawing-pack-pergola");
});
