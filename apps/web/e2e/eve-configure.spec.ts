import { configuratorService, modelService } from "@cpq-platform/services";
import { expect, test } from "@playwright/test";
import { boardDb, ownerContext, seedTeam } from "./boards/fixture";
import { newOrganization } from "./helpers";

// The choices, not the 3D: without WebGL the page draws in 2D, and a CI machine keeps up.
test.use({ launchOptions: { args: ["--disable-3d-apis"] } });

/**
 * Board G9 (F4.9): eve beside the configurator, with the stand-in model (EVE_MODEL=fake) that calls the tool a message
 * names. eve proposes values, the engine reads them with the price, and only the person applies them.
 */
test("eve proposes a configuration, the person discards or applies it (G9)", async ({ page }) => {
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
  const width = page.getByRole("textbox", { name: "Larghezza" });
  await expect(width).toHaveValue("");
  await page.getByRole("button", { name: "Chiedi a eve" }).click();
  const sheet = page.getByRole("dialog", { name: "Assistente di configurazione" });
  await expect(sheet.getByText(/Racconta a eve cosa chiede il cliente/)).toBeVisible();
  const composer = sheet.getByRole("textbox", { name: "Descrivi cosa serve al cliente…" });
  const propose = (selections: Record<string, unknown>) =>
    `/propose_configuration ${JSON.stringify({ productId: product.id, selections })}`;

  await composer.fill(propose({ larghezza: 3000 }));
  await composer.press("Enter");
  const first = sheet.getByTestId("eve-configuration").first();
  await expect(first.getByText("Proposta di eve")).toBeVisible();
  await first.getByRole("button", { name: "Scarta" }).click();
  await expect(first.getByText("Scartata")).toBeVisible();
  await expect(width).toHaveValue("");

  await composer.fill(propose({ larghezza: 5000, profondita: 4000, colore: "ral7016", led: true }));
  await composer.press("Enter");
  const second = sheet.getByTestId("eve-configuration").nth(1);
  await expect(second.getByText("Larghezza")).toBeVisible();
  await expect(second.getByText("Nuovo prezzo")).toBeVisible();
  await expect(second.getByText(/Fonte: richiesta del cliente · /)).toBeVisible();
  await second.scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath("g9-desktop.png") });
  await second.getByRole("button", { name: "Applica 4 scelte" }).click();
  await expect(second.getByText("Applicata")).toBeVisible();
  await expect(width).toHaveValue("5.000 mm");
  await expect(page.getByRole("textbox", { name: "Profondità" })).toHaveValue("4.000 mm");
});
