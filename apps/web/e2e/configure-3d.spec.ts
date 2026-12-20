import { configuratorService, modelService } from "@cpq-platform/services";
import { expect, test } from "@playwright/test";
import { boardDb, ownerContext, seedTeam } from "./boards/fixture";
import { newOrganization } from "./helpers";

test("a product from a pack with a part library is configured in 3D (G26)", async ({ page }) => {
  test.setTimeout(180_000);
  const db = boardDb();
  const email = await newOrganization(page, "Aurora Pergole");
  const owner = await ownerContext(db, email);
  const team = await seedTeam(db, owner);
  const modeler = { ...owner, userId: team.Marco ?? owner.userId, role: "modeler" } as const;
  const line = await configuratorService.create(db, owner, { name: "Pergole", sector: null });
  const product = await modelService.createFromPack(db, owner, {
    configuratorId: line.id,
    packId: "tende-pergole/tenda_pergola",
    name: "Tenda a pergola",
  });
  await modelService.requestReview(db, modeler, product.id);
  await modelService.approve(db, owner, product.id);
  await modelService.publish(db, modeler, product.id);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/it/app/configure/${product.id}`);
  await expect(page.getByText("Scegli il prodotto e le misure")).toBeVisible();
  const views = page.getByRole("radiogroup", { name: "Vista del disegno" });
  await expect(views.getByRole("radio", { name: "3D" })).toBeChecked();
  const viewer = page.locator('[data-slot="viewer-3d"]');
  await expect(viewer.getByRole("application", { name: /Vista 3D di Tenda a pergola/ })).toBeAttached();
  // The engine runs here; whether the device draws 3D or not, the view settles (the 2D drawing stands in).
  await expect(viewer).toHaveAttribute("data-status", /ready|unsupported/);

  // A pergola, measured: the engine describes it, the pack's library draws it.
  await page.getByRole("radio", { name: "pergola_bioclimatica" }).click();
  await page.getByLabel("Larghezza (mm)").fill("4000");
  await page.getByLabel("Sporgenza (mm)").fill("3500");
  await page.getByLabel("Altezza montanti (mm)").fill("2500");
  await page.getByLabel("Altezza montanti (mm)").blur();
  await viewer.scrollIntoViewIfNeeded();
  await expect(viewer).toHaveAttribute("data-status", /ready|unsupported/);
  await page.screenshot({ path: test.info().outputPath("g26-3d.png") });
});
