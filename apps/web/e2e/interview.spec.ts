import { eveProposalsService, modelService } from "@cpq-platform/services";
import { expect, test } from "@playwright/test";
import { boardDb, lineOf, ownerContext } from "./boards/fixture";
import { newOrganization } from "./helpers";

/**
 * F4.7 (boards F12, F4), with the stand-in model (EVE_MODEL=fake) that calls the tool a message names: eve asks, a
 * person answers, and a proposal can quote only what they really wrote.
 */
test("a person tells eve about a product, one question at a time (F12, F4)", async ({ page }) => {
  test.setTimeout(90_000);
  const db = boardDb();
  const email = await newOrganization(page, "Aurora Pergole");
  const owner = await ownerContext(db, email);
  const product = await modelService.createProduct(db, owner, {
    configuratorId: await lineOf(db, owner, "pa_2"),
    key: "pa_2",
    name: "Pergola addossata",
  });
  const asked = async () => (await eveProposalsService.review(db, owner, product.id)).questions;

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/it/app/products/${product.id}/interview`);
  await page.getByRole("button", { name: "Inizia l’intervista" }).click();
  const composer = page.getByRole("textbox", { name: "Rispondi…" });
  const send = page.getByRole("button", { name: "Invia", exact: true });
  const say = async (words: string) => {
    await expect(send).toBeEnabled();
    await composer.fill(words);
    await composer.press("Enter");
  };
  const ask = (question: string, topic: string, options: string[] = []) =>
    say(`/ask_question ${JSON.stringify({ productId: product.id, topic, question, options })}`);

  const talk = page.getByTestId("interview");
  await ask("Quali larghezze producete?", "structure");
  await expect(talk.getByText("Quali larghezze producete?")).toBeVisible();
  await say("Da 1000 a 6000 mm, non oltre.");
  await expect(talk.getByText("Da 1000 a 6000 mm, non oltre.")).toBeVisible();
  const [first] = await asked();
  expect(first).toMatchObject({ status: "answered", answer: "Da 1000 a 6000 mm, non oltre.", topic: "structure" });

  const width = {
    title: "Larghezza",
    command: {
      type: "attribute.add",
      attribute: { id: "larghezza", label: "Larghezza", type: "quantity", unit: "mm", min: 1000, max: 6000 },
    },
    confidence: "high",
  };
  const from = (quote: string) => ({ ...width, sources: [{ questionId: first?.id, quote }] });
  await say(
    `/propose_from_documents ${JSON.stringify({ productId: product.id, proposals: [from("fino a 7000"), from("Da 1000 a 6000 mm")] })}`,
  );
  await expect(page.getByRole("link", { name: "Rivedi le proposte" })).toBeVisible();

  await ask("Il montante si paga a parte?", "prices", ["Sì", "No, è incluso"]);
  await expect(page.getByRole("checkbox", { name: "Struttura e misure, coperto" })).toBeVisible();
  await page.screenshot({ path: "/tmp/f12.png" });
  await expect(page.getByRole("button", { name: "No, è incluso" })).toBeEnabled();
  await page.getByRole("button", { name: "No, è incluso" }).click();
  await expect(page.getByRole("button", { name: "No, è incluso" })).toHaveCount(0);
  await ask("Quanto pesa?", "limits");
  await expect(talk.getByText("Quanto pesa?")).toBeVisible();

  // The interview is the product's: it is there again after a pause, and the question waits in eve's panel too.
  await page.getByRole("link", { name: "Metti in pausa" }).click();
  await page.goto(`/it/app/products/${product.id}/editor`);
  await page.getByRole("button", { name: "Chiedi a eve" }).click();
  const panel = page.getByRole("complementary", { name: "eve" });
  await panel
    .getByRole("radio", { name: "Domande 1" })
    .or(panel.getByRole("button", { name: "Domande 1" }))
    .click();
  await page.screenshot({ path: "/tmp/f4.png" });
  await panel.getByRole("button", { name: "Non lo so" }).click();
  await expect(panel.getByText("Nessuna domanda aperta")).toBeVisible();
  await page.goto(`/it/app/products/${product.id}/interview`);
  await expect(talk.getByText("Saltata")).toBeVisible();

  const review = await eveProposalsService.review(db, owner, product.id);
  expect(review.questions.map((q) => q.status)).toEqual(["answered", "answered", "dismissed"]);
  expect(review.proposals.map((p) => p.sources[0]?.quote)).toEqual(["Da 1000 a 6000 mm"]);
});
