import { configuratorService, modelService } from "@cpq-platform/services";
import { expect, test } from "@playwright/test";
import { boardDb, ownerContext, seedTeam } from "./boards/fixture";
import { newOrganization } from "./helpers";

// The choices, not the 3D (configure-3d.spec.ts): without WebGL the page draws in 2D, and a CI machine keeps up.
test.use({ launchOptions: { args: ["--disable-3d-apis"] } });

test("a choice shows only what the earlier ones leave, and one answer left is not asked", async ({ page }) => {
  test.setTimeout(180_000);
  const db = boardDb();
  const email = await newOrganization(page, "Serramenti Bianchi");
  const owner = await ownerContext(db, email);
  const team = await seedTeam(db, owner);
  const modeler = { ...owner, userId: team.Marco ?? owner.userId, role: "modeler" } as const;
  const line = await configuratorService.create(db, owner, { name: "Finestre", sector: null });
  const product = await modelService.createFromPack(db, owner, {
    configuratorId: line.id,
    packId: "serramenti/finestra",
    name: "Finestra",
  });
  await modelService.requestReview(db, modeler, product.id);
  await modelService.approve(db, owner, product.id);
  await modelService.publish(db, modeler, product.id);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/it/app/configure/${product.id}`);
  const steps = page.getByRole("navigation", { name: "Passi" });
  const type = page.getByRole("group", { name: "Tipologia" });
  const opening = page.getByRole("group", { name: "Apertura" });

  // Two sashes open in more than one way; a fixed or a tilting window in one: nothing to ask, the summary says it.
  await type.getByRole("radio", { name: /^Due ante/ }).click();
  await expect(opening.getByRole("radio")).not.toHaveCount(0);
  await expect(opening.getByRole("radio", { name: /^Fissa/ })).toHaveCount(0);
  await type.getByRole("radio", { name: /^Fisso/ }).click();
  await expect(opening).toHaveCount(0);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: test.info().outputPath("fisso.png") });
  await type.getByRole("radio", { name: /^Vasistas/ }).click();
  // The proposed height is past a tilting window's: said first, like any choice that gives way.
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Accetta le modifiche" }).click();
  await expect(opening).toHaveCount(0);
  await expect(steps.getByText("Vasistas, Ribalta")).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("tipologia.png") });

  // PVC, proposed or chosen: only its profiles.
  await page.getByRole("button", { name: "Avanti" }).click();
  const material = page.getByRole("group", { name: "Materiale" });
  const profile = page.getByRole("group", { name: "Profilo" });
  await expect(profile.getByRole("radio")).toHaveCount(2);
  await material.getByRole("radio", { name: /^PVC/ }).click();
  await expect(profile.getByRole("radio")).toHaveCount(2);
  await profile.getByRole("radio", { name: /82/ }).click();
  await page.screenshot({ path: test.info().outputPath("materiale.png") });

  // The materials all stay: another one takes the profile with it, shown first.
  await expect(material.getByRole("radio")).toHaveCount(4);
  await material.getByRole("radio", { name: /^Legno(?!-)/ }).click();
  await expect(dialog.getByText("Profilo", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Accetta le modifiche" }).click();
  await expect(profile.getByRole("radio")).toHaveCount(2);
  await expect(profile.getByRole("radio", { name: /^Legno 68/ })).toBeVisible();

  // The profile is required: until it is chosen the way on is closed and says what for; the way back stays open.
  const on = page.getByRole("button", { name: "Avanti" });
  await expect(on).toBeDisabled();
  await expect(page.getByText("Per andare avanti manca: Profilo").filter({ visible: true })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("manca.png") });
  await page.getByRole("button", { name: "Indietro" }).click();
  await expect(steps.getByRole("button", { name: /^Materiale\s*manca Profilo/ })).toBeVisible();
  await expect(steps.getByRole("button", { name: /^Misure/ })).toBeDisabled();
  await page.screenshot({ path: test.info().outputPath("indietro.png") });
  await on.click();

  // The measures have a slider; how many pieces is typed.
  await profile.getByRole("radio", { name: /^Legno 68/ }).click();
  await on.click();
  await expect(page.getByRole("textbox", { name: "Quantità" })).toBeVisible();
  await expect(page.getByRole("slider", { name: /^Larghezza/ })).toBeVisible();
  await expect(page.getByRole("slider", { name: "Quantità" })).toHaveCount(0);

  // A step left as proposed is done too: seen and gone past, with nothing missing. An optional one stops nobody.
  await on.click();
  await on.click();
  for (const name of ["Tipologia", "Materiale", "Misure", "Vetro e colori"])
    await expect(steps.getByRole("button", { name: new RegExp(`^${name}.*, fatto`) })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("fatti.png") });
});
