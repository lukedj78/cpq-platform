import { configuratorService, modelService } from "@cpq-platform/services";
import { expect, test } from "@playwright/test";
import { boardDb, ownerContext, seedTeam } from "./boards/fixture";
import { act, newOrganization } from "./helpers";

// The steps, not the 3D: a CI machine keeps up.
test.use({ launchOptions: { args: ["--disable-3d-apis"] } });

test("on a phone each step opens from its top, the arrow goes back one, and a measure reads as it is written", async ({
  page,
}) => {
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

  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto(`/it/app/configure/${product.id}`);
  const on = page.getByRole("button", { name: "Avanti", exact: true });
  const back = page.getByRole("button", { name: "Indietro", exact: true });
  // From the first step the arrow leaves.
  await expect(page.getByRole("link", { name: "Indietro", exact: true })).toBeVisible();
  // The last option: the page is scrolled down when the step changes.
  await page.getByRole("radio", { name: /^Anta e ribalta/ }).click();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await on.click();
  await expect(page.getByText(/Passo 2 di \d · Materiale/i)).toBeInViewport();
  await on.click();
  await expect(page.getByText(/Passo 3 di \d · Misure/i)).toBeInViewport();

  const width = page.getByRole("textbox", { name: "Larghezza (mm)" });
  await width.fill("1.300");
  await width.blur();
  await expect(width).toHaveValue("1.300");
  await expect(width).not.toHaveAttribute("aria-invalid", "true");

  await back.click();
  await expect(page.getByText(/Passo 2 di \d · Materiale/i)).toBeInViewport();
  await on.click();
  await expect(width).toHaveValue("1.300");

  // The price's detail: each line says how it was worked out, and a cross closes it.
  expect((await act(page, { ref: "Vedi il dettaglio", action: "press" })).error).toBeUndefined();
  const detail = page.getByRole("dialog", { name: "Dettaglio del prezzo" });
  await expect(detail.getByText(/ · [\d,]+ m²$/).first()).toBeVisible();
  await detail.getByRole("button", { name: "Chiudi" }).click();
  await expect(detail).toBeHidden();
});
