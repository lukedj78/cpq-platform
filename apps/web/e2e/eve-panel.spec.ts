import { configuratorService, modelService } from "@cpq-platform/services";
import { expect, type Page, test } from "@playwright/test";
import { boardDb, ownerContext } from "./boards/fixture";
import { newOrganization } from "./helpers";

/**
 * Board F1 (F4.12): eve beside the editor, with the stand-in model (EVE_MODEL=fake) that calls the tool a message
 * names. eve's change waits for the person: declined, nothing changes; accepted, the draft has it.
 */
async function windowDraft(page: Page) {
  const email = await newOrganization(page, "Serramenti Eve");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const line = await configuratorService.create(db, ctx, { name: "Finestre", sector: null });
  const product = await modelService.createFromPack(db, ctx, {
    configuratorId: line.id,
    packId: "serramenti/finestra",
  });
  return { id: product.id, url: `/it/app/products/${product.id}/editor`, db, ctx };
}

const ask = (productId: string, label: string) =>
  `/apply_change ${JSON.stringify({ productId, command: { type: "product.rename", label }, summary: `Rinomina il prodotto in ${label}` })}`;

test("eve proposes, the person declines or accepts, the draft follows (F1)", async ({ page }) => {
  const { id, url, db, ctx } = await windowDraft(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  await page.getByRole("button", { name: "Chiedi a eve" }).click();
  const panel = page.getByRole("complementary", { name: "eve" });
  await expect(panel.getByText(/Chiedi a eve di aggiungere/)).toBeVisible();

  const composer = panel.getByRole("textbox", { name: "Rispondi o chiedi una modifica…" });
  await composer.fill(ask(id, "Finestra rifiutata"));
  await composer.press("Enter");
  const first = panel.getByTestId("eve-proposal").first();
  await expect(first.getByText("Rinomina il prodotto in Finestra rifiutata")).toBeVisible();
  // Board F5: the proposal opens over the page with what the engine says it does; closed, it waits in the panel.
  const dialog = page.getByTestId("eve-proposal-dialog");
  await expect(dialog.getByText("eve propone 1 modifica alla bozza")).toBeVisible();
  await expect(dialog.getByText(/^~ prodotto .+: modificato \(label\)$/)).toBeVisible();
  await expect(dialog.getByText("motore: bozza valida")).toBeVisible();
  await dialog.getByRole("button", { name: "Chiudi" }).first().click();
  await expect(dialog).toHaveCount(0);
  await first.getByRole("button", { name: "Rifiuta" }).click();
  await expect(first.getByText("Rifiutata", { exact: true })).toBeVisible();
  expect((await modelService.getDraft(db, ctx, id)).document.model.label).not.toBe("Finestra rifiutata");

  await composer.fill(ask(id, "Finestra di eve"));
  await composer.press("Enter");
  const second = panel.getByTestId("eve-proposal").nth(1);
  await expect(second.getByText("Rinomina il prodotto in Finestra di eve")).toBeVisible();
  await expect(dialog.getByText("Hai chiesto:", { exact: false })).toBeVisible();
  await dialog.getByRole("button", { name: "Applica alla bozza" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(second.getByText("Applicata alla bozza")).toBeVisible();
  // In the draft, under the person's name and eve's channel.
  await expect
    .poll(async () => (await modelService.getDraft(db, ctx, id)).document.model.label)
    .toBe("Finestra di eve");
  // Closed and opened again, the conversation is where it was.
  await panel.getByRole("button", { name: "Chiudi eve" }).click();
  await expect(panel).toHaveCount(0);
  await page.getByRole("button", { name: "Chiedi a eve" }).click();
  await expect(panel.getByTestId("eve-proposal")).toHaveCount(2);
  await expect(panel.getByText("Applicata alla bozza")).toBeVisible();
  const log = await modelService.history(db, ctx, id);
  expect(log.at(-1)).toMatchObject({ channel: "eve", authorId: ctx.userId });
});

test("eve's work shows on its page and at the menu's foot (F9)", async ({ page }) => {
  const { id, url } = await windowDraft(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  await page.getByRole("button", { name: "Chiedi a eve" }).click();
  const panel = page.getByRole("complementary", { name: "eve" });
  const composer = panel.getByRole("textbox", { name: "Rispondi o chiedi una modifica…" });
  await composer.fill(ask(id, "Finestra di eve"));
  await composer.press("Enter");
  await page.getByTestId("eve-proposal-dialog").getByRole("button", { name: "Applica alla bozza" }).click();
  await expect(panel.getByText("Applicata alla bozza")).toBeVisible();

  // The editor has the whole screen: the menu, with eve's work at its foot, is on the other pages.
  await page.goto("/it/app/reviews");
  await page.getByRole("link", { name: /Attività di eve/ }).click();
  await expect(page.getByRole("heading", { name: "Attività di eve", level: 1 })).toBeVisible();
  const row = page.getByRole("row").filter({ hasText: "Modifica in conversazione" });
  await expect(row).toContainText("Rinomina il prodotto in Finestra di eve");
  await expect(row).toContainText("finita");
  await expect(row).toContainText("1 comando");
  // Reading documents and interviews come with their own work: their buttons keep their place, off.
  await expect(page.getByRole("button", { name: "Carica documenti" })).toBeDisabled();
});

test("eve's waiting change shows on the map until it is answered (F3.7.11)", async ({ page }) => {
  const { id, url } = await windowDraft(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url);
  await page.getByRole("button", { name: "Chiedi a eve" }).click();
  const panel = page.getByRole("complementary", { name: "eve" });
  const composer = panel.getByRole("textbox", { name: "Rispondi o chiedi una modifica…" });
  await composer.fill(
    `/apply_change ${JSON.stringify({ productId: id, command: { type: "module.add", module: { id: "cassonetto_eve", label: "Cassonetto di eve" } }, summary: "Aggiungi il Modulo Cassonetto" })}`,
  );
  await composer.press("Enter");
  const proposed = page.locator('[data-slot="flow-node"][data-change="proposed"]');
  await expect(proposed).toHaveCount(1);
  await expect(proposed).toContainText("Cassonetto");
  await expect(proposed).toContainText("proposta");
  await page.getByTestId("eve-proposal-dialog").getByRole("button", { name: "Chiudi" }).first().click();
  await panel.getByTestId("eve-proposal").first().getByRole("button", { name: "Rifiuta" }).click();
  await expect(proposed).toHaveCount(0);
  await expect(page.locator('[data-slot="flow-node"]').filter({ hasText: "Cassonetto di eve" })).toHaveCount(0);
});
