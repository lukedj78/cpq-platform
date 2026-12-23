import { parseDrawing } from "@cpq-platform/engine";
import { configuratorService, modelService } from "@cpq-platform/services";
import { expect, type Page, test } from "@playwright/test";
import { boardDb, ownerContext } from "./boards/fixture";
import { newOrganization } from "./helpers";

/** A pergola of the Tende e pergole pack, as a draft without a drawing schema. */
async function pergola(page: Page) {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const line = await configuratorService.create(db, ctx, { name: "Pergole", sector: null });
  const product = await modelService.createFromPack(db, ctx, {
    configuratorId: line.id,
    packId: "tende-pergole/pb_300",
  });
  return { id: product.id, db, ctx };
}
const shot = async (page: Page, name: string) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
};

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
