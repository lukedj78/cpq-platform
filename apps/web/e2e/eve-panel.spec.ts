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
  await first.getByRole("button", { name: "Rifiuta" }).click();
  await expect(first.getByText("Rifiutata", { exact: true })).toBeVisible();
  expect((await modelService.getDraft(db, ctx, id)).document.model.label).not.toBe("Finestra rifiutata");

  await composer.fill(ask(id, "Finestra di eve"));
  await composer.press("Enter");
  const second = panel.getByTestId("eve-proposal").nth(1);
  await expect(second.getByText("Rinomina il prodotto in Finestra di eve")).toBeVisible();
  await second.getByRole("button", { name: "Accetta" }).click();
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
