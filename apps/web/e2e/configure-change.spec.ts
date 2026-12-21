import { configuratorService, modelService } from "@cpq-platform/services";
import { expect, test } from "@playwright/test";
import { boardDb, ownerContext, seedTeam } from "./boards/fixture";
import { newOrganization } from "./helpers";

test("an option that changes other choices shows them first (G27)", async ({ page }) => {
  test.setTimeout(180_000);
  const db = boardDb();
  const email = await newOrganization(page, "Aurora Pergole");
  const owner = await ownerContext(db, email);
  const team = await seedTeam(db, owner);
  const modeler = { ...owner, userId: team.Marco ?? owner.userId, role: "modeler" } as const;
  const line = await configuratorService.create(db, owner, { name: "Pergole", sector: null });
  const product = await modelService.createFromPack(db, owner, {
    configuratorId: line.id,
    packId: "tende-pergole/pb_300",
    name: "Pergola PB-300",
  });
  await modelService.requestReview(db, modeler, product.id);
  await modelService.approve(db, owner, product.id);
  await modelService.publish(db, modeler, product.id);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/it/app/configure/${product.id}`);
  const bar = page.getByRole("complementary", { name: "Preventivo" });
  // The slider and the field hold the same measure, over the same range.
  const width = page.getByRole("textbox", { name: "Larghezza" });
  const slider = page.getByRole("slider", { name: "Larghezza" });
  await expect(slider).toHaveValue("4000");
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(width).toHaveValue("4.050 mm");
  await page.keyboard.press("End");
  await expect(width).toHaveValue("6.000 mm");
  // Under 3.600 mm the central post goes: said under the measure as it is dragged, gone once the post is back.
  await page.keyboard.press("Home");
  await expect(width).toHaveValue("2.000 mm");
  await expect(page.getByText("Cambia anche: Montante centrale (assente)")).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("g27-soglia.png") });
  await width.fill("4000");
  await width.blur();
  await expect(slider).toHaveValue("4000");
  await expect(page.getByText("Cambia anche: Montante centrale (assente)")).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath("g27-misure.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: test.info().outputPath("g27-misure-tel.png") });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("textbox", { name: "Profondità" }).fill("3500");
  await page.getByRole("button", { name: /^Avanti/ }).click();
  await page.getByRole("radio", { name: /^Autoportante/ }).click();
  await expect(bar.getByText("8.412,00 €")).toBeVisible();

  // The recess stops at 3.000 mm: it can be taken, and says beforehand what it moves.
  const recess = page.getByRole("radio", { name: /^A incasso/ });
  await expect(page.getByText("Cambia anche: Larghezza")).toBeVisible();
  await expect(page.getByText("−420,00 €")).toBeVisible();
  await recess.click();
  const dialog = page.getByRole("dialog", { name: "“A incasso” cambia altre 2 scelte" });
  await expect(dialog).toContainText(
    "A incasso arriva a 3.000 mm di larghezza. Il resto della configurazione non cambia.",
  );
  await expect(dialog).toContainText("7.992,00 €");
  await page.waitForTimeout(500);
  await page.screenshot({ path: test.info().outputPath("g27-cambia.png") });

  // Nothing has changed until it is accepted.
  await dialog.getByRole("button", { name: "Annulla" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("radio", { name: /^Autoportante/ })).toBeChecked();
  await expect(bar.getByText("8.412,00 €")).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await recess.click();
  await expect(dialog).toBeVisible();
  await page.waitForTimeout(700);
  await page.screenshot({ path: test.info().outputPath("g27-cambia-tel.png") });
  await dialog.getByRole("button", { name: "Accetta le modifiche" }).click();
  await expect(dialog).toBeHidden();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(recess).toBeChecked();
  await expect(bar.getByText("7.992,00 €")).toBeVisible();
  await page.getByRole("button", { name: "Indietro" }).click();
  await expect(page.getByRole("textbox", { name: "Larghezza" })).toHaveValue("3.000 mm");
});
