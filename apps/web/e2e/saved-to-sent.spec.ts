import { configurationService, configuratorService, modelService } from "@cpq-platform/services";
import { expect, test } from "@playwright/test";
import { boardDb, ownerContext, seedTeam } from "./boards/fixture";
import { newOrganization, uniqueEmail } from "./helpers";

test("a saved window reopens with its drawing, and its quote says why it did not leave", async ({ page }) => {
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
  const version = await modelService.getLatestVersion(db, owner, product.id);
  const saved = await configurationService.save(db, owner, {
    versionId: version.id,
    date: "2026-12-22",
    input: {
      name: "Finestra",
      selections: { larghezza: 1200, altezza: 1400, zanzariera: true, zanzariera_tipo: "plisse" },
    },
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/it/app/configurations/${saved.id}`);
  // The same views as while it was being configured.
  const views = page.getByRole("radiogroup", { name: "Vista del disegno" });
  for (const name of ["3D", "Prospetto"]) await expect(views.getByRole("radio", { name })).toBeEnabled();
  await expect(page.locator('[data-slot="viewer-3d"]')).toHaveAttribute("data-status", /ready|unsupported/);

  await page.getByRole("button", { name: "Aggiungi al preventivo" }).click();
  await page.waitForURL(/quotes\/.+/);
  // The position in words that stand on their own.
  await expect(page.getByText(/^1\.200 × 1\.400 · Due ante · .*Zanzariera · Plissé/)).toBeVisible();

  await page.getByLabel("A", { exact: true }).fill("rossi");
  await page.getByRole("button", { name: "Invia", exact: true }).click();
  const dialog = page.getByRole("dialog");
  // Named as its product, the quote greets nobody by that name.
  await expect(dialog.getByLabel("Messaggio")).toHaveValue(/^Buongiorno, ecco il preventivo per Finestra/);
  await dialog.getByRole("button", { name: "Invia" }).click();
  await expect(dialog.getByText("Controlla gli indirizzi: uno non è un'email valida.")).toBeVisible();
  // No email service here: the quote does not leave, and the page says so.
  await dialog.getByLabel("A", { exact: true }).fill(uniqueEmail("cliente"));
  await dialog.getByRole("button", { name: "Invia" }).click();
  await expect(dialog.getByText(/L'email non è partita/)).toBeVisible();

  // An address with an id that leads nowhere, or cut short.
  for (const path of ["quotes", "configurations", "configure"])
    for (const id of ["00000000-0000-4000-8000-000000000000", saved.id.slice(0, 9)]) {
      await page.goto(`/it/app/${path}/${id}`);
      await expect(page.getByRole("heading", { name: "Questa pagina non esiste" })).toBeVisible();
    }
});

test("a wrong sign-in code says so", async ({ page }) => {
  await page.goto("/it/sign-in");
  await page.getByLabel("Email di lavoro").fill(uniqueEmail("nuovo"));
  await page.getByRole("button", { name: "Inviami il codice" }).click();
  await page.locator("#otp").fill("000000");
  await page.getByRole("button", { name: "Verifica", exact: true }).click();
  await expect(page.getByText("Codice non valido o scaduto.")).toBeVisible();
});
