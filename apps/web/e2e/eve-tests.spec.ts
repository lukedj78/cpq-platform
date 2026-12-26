import { modelService } from "@cpq-platform/services";
import { expect, test } from "@playwright/test";
import { boardDb, lineOf, ownerContext } from "./boards/fixture";
import { newOrganization } from "./helpers";

/**
 * F4.4 (board E5), with the stand-in model (EVE_MODEL=fake) that calls the tool a message names: eve proposes tests,
 * the engine runs them on the draft, and only what a person takes joins the product's tests.
 */
test("eve proposes tests, a person takes, corrects or refuses each one (E5)", async ({ page }) => {
  test.setTimeout(90_000);
  const db = boardDb();
  const email = await newOrganization(page, "Aurora Pergole");
  const owner = await ownerContext(db, email);
  const product = await modelService.createProduct(db, owner, {
    configuratorId: await lineOf(db, owner, "pb_3"),
    key: "pb_3",
    name: "Pergola bioclimatica",
  });
  for (const command of [
    { type: "attribute.add", attribute: { id: "sensore", label: "Sensore pioggia", type: "boolean" } },
    { type: "attribute.add", attribute: { id: "motore", label: "Motore", type: "boolean" } },
    {
      type: "rule.add",
      rule: {
        id: "r_14",
        label: "R-14 sensore pioggia",
        when: { k: "cmp", op: "==", a: { k: "ref", id: "sensore" }, b: { k: "lit", v: true } },
        actions: [{ do: "require", attr: "motore", values: [true] }],
        reason: "Il sensore muove il motore",
      },
    },
  ])
    await modelService.applyCommand(db, owner, product.id, command);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/it/app/products/${product.id}?tab=tests`);
  await page.getByRole("button", { name: "Proposte di eve" }).click();
  await expect(page.getByText("Nessun test da aggiungere")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Chiedi a eve" }).click();

  const panel = page.getByRole("complementary", { name: "eve" });
  const composer = panel.getByRole("textbox", { name: "Rispondi o chiedi una modifica…" });
  await expect(composer).toHaveValue(/Proponi i test che mancano/);
  const sources = [{ elementId: "r_14" }];
  const tests = [
    {
      test: {
        name: "Sensore senza motore",
        selections: { sensore: true, motore: false },
        expectation: { status: "invalid" },
      },
      sources,
    },
    {
      test: { name: "Sensore solo", selections: { sensore: true }, expectation: { values: { motore: true } } },
      sources,
    },
    {
      test: { name: "Inventato", selections: { sensore: true }, expectation: { values: { motore: false } } },
      sources,
    },
  ];
  await composer.fill(`/propose_tests ${JSON.stringify({ productId: product.id, tests })}`);
  await composer.press("Enter");
  // What the model does not say comes back to eve; the others wait for the person.
  await expect(panel.getByText(/the model does not say so/)).toBeVisible();

  await page.goto("/it/app/eve");
  await page.getByRole("link", { name: /test/i }).first().click();
  await page.getByRole("button", { name: "Proposte di eve · 2" }).click();
  const sheet = page.getByRole("dialog");
  const card = (name: string) => sheet.getByTestId("proposed-test").filter({ hasText: name });
  await expect(card("Sensore senza motore").getByText("Sensore pioggia: Sì, Motore: No")).toBeVisible();
  await expect(card("Sensore senza motore").getByText("R-14 sensore pioggia", { exact: true })).toBeVisible();
  await expect(sheet.getByText("passa sulla bozza")).toHaveCount(2);
  await page.screenshot({ path: "/tmp/e5.png" });

  await sheet.getByRole("button", { name: "Modifica Sensore solo" }).click();
  await page.getByLabel("Nome del caso").fill("Il sensore porta il motore");
  await page.getByRole("button", { name: "Salva" }).click();
  await expect(sheet.getByTestId("proposed-test")).toHaveCount(1);
  await sheet.getByRole("button", { name: "Rifiuta Sensore senza motore" }).click();
  await expect(sheet.getByText("Nessun test da aggiungere")).toBeVisible();

  const cases = await modelService.listTestCases(db, owner, product.id);
  expect(cases.map((c) => [c.name, (c.expectation as { values?: unknown }).values])).toEqual([
    ["Il sensore porta il motore", { motore: true }],
  ]);
});
