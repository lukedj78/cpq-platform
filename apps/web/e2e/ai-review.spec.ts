import { documentPrefix, documentsService, modelService, passagesOf } from "@cpq-platform/services";
import { expect, test } from "@playwright/test";
import { boardDb, lineOf, ownerContext } from "./boards/fixture";
import { newOrganization } from "./helpers";

/**
 * F4.3 and F4.5 (board F3), with the stand-in model (EVE_MODEL=fake) that calls the tool a message names: eve files
 * what a document says, a person refuses, corrects and accepts, and only then the draft has it.
 */
test("eve proposes from a document, a person decides on each proposal (F3)", async ({ page }) => {
  test.setTimeout(90_000);
  const db = boardDb();
  const email = await newOrganization(page, "Aurora Pergole");
  const owner = await ownerContext(db, email);
  const product = await modelService.createProduct(db, owner, {
    configuratorId: await lineOf(db, owner, "pa_1"),
    key: "pa_1",
    name: "Pergola addossata",
  });
  const { id: documentId } = await documentsService.record(db, owner, {
    productId: product.id,
    name: "listino.pdf",
    contentType: "application/pdf",
    sizeBytes: 1000,
    pathname: `${documentPrefix(owner.organizationId)}x/listino.pdf`,
  });
  await documentsService.setConversion(db, owner, documentId, {
    status: "ready",
    markdownPathname: `${documentPrefix(owner.organizationId)}x/listino.pdf.md`,
    pages: 2,
    passages: passagesOf(
      "<!-- page 1 -->\nLarghezza da 1000 a 6000 mm.\n\n<!-- page 2 -->\nOltre 4500 mm serve il montante, a richiesta.",
    ),
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/it/app/products/${product.id}/ai-review`);
  await expect(page.getByText("Nessuna proposta di eve")).toBeVisible();

  await page.getByRole("button", { name: "Chiedi a eve" }).click();
  const panel = page.getByRole("complementary", { name: "eve" });
  const composer = panel.getByRole("textbox", { name: "Rispondi o chiedi una modifica…" });
  const source = (position: number, quote: string) => [{ documentId, position, quote }];
  const proposals = [
    {
      title: "Larghezza",
      command: {
        type: "attribute.add",
        attribute: { id: "larghezza", label: "Larghezza", type: "quantity", unit: "mm", min: 1000, max: 6000 },
      },
      sources: source(0, "Larghezza da 1000 a 6000 mm"),
      confidence: "high",
    },
    {
      title: "Montante",
      command: { type: "attribute.add", attribute: { id: "montante", label: "Montante", type: "boolean" } },
      sources: source(1, "serve il montante"),
      confidence: "high",
    },
    {
      title: "Montante oltre 4,5 m",
      command: {
        type: "constraint.add",
        constraint: {
          id: "c_montante",
          severity: "hard",
          expr: {
            k: "implies",
            a: { k: "cmp", op: ">", a: { k: "ref", id: "larghezza" }, b: { k: "lit", v: 4500 } },
            b: { k: "cmp", op: "==", a: { k: "ref", id: "montante" }, b: { k: "lit", v: true } },
          },
          message: "Oltre 4,5 m serve il montante",
        },
      },
      sources: source(1, "Oltre 4500 mm serve il montante"),
      confidence: "medium",
    },
    {
      title: "Motore",
      command: { type: "attribute.add", attribute: { id: "motore", type: "boolean" } },
      sources: source(1, "il motore è di serie"),
      confidence: "high",
    },
  ];
  await composer.fill(`/propose_from_documents ${JSON.stringify({ productId: product.id, proposals })}`);
  await composer.press("Enter");
  // The invented quote comes back to eve; the others wait for the person.
  await expect(panel.getByText(/does not say/)).toBeVisible();

  await page.goto(`/it/app/eve`);
  await page.getByRole("link", { name: "Lettura documenti" }).click();
  await expect(page.getByText("3 proposte da 1 documento")).toBeVisible();
  await expect(page.getByText("motore: valida se accetti tutto")).toBeVisible();
  const row = (title: string) => page.getByTestId("proposal").filter({ has: page.getByText(title, { exact: true }) });

  // The constraint reads attributes that are not in the draft yet: the engine refuses it, and says why.
  await page.getByRole("button", { name: "Accetta Montante oltre 4,5 m" }).click();
  await expect(page.getByText("Accettando Montante oltre 4,5 m la bozza diventa non valida")).toBeVisible();
  await expect(row("Montante oltre 4,5 m").getByText("accettata")).toHaveCount(0);

  await page.getByRole("button", { name: "Accetta le 2 ad alta fiducia" }).click();
  await expect(row("Larghezza").getByText("accettata")).toBeVisible();
  await expect(row("Montante").getByText("accettata")).toBeVisible();

  await row("Montante oltre 4,5 m").getByRole("button", { name: "listino.pdf · p. 2" }).click();
  await expect(page.getByTestId("passage").locator("mark")).toHaveText("Oltre 4500 mm serve il montante");

  await page.getByRole("button", { name: "Modifica Montante oltre 4,5 m" }).click();
  const dialog = page.getByRole("dialog");
  const expression = dialog.getByRole("textbox", { name: "Espressione" });
  await expression.fill((await expression.inputValue()).replace(/4_?500/, "5000"));
  await dialog.getByRole("button", { name: "Accetta con le modifiche" }).click();
  await expect(page.getByText("Hai deciso su tutte le proposte")).toBeVisible();
  await expect(page.getByText(/3 accettate, 0 rifiutate/)).toBeVisible();

  const { document, eveCount } = await modelService.getDraft(db, owner, product.id);
  expect(document.model.attributes.map((a) => a.id)).toEqual(["larghezza", "montante"]);
  expect(JSON.stringify(document.model.constraints)).toContain("5000");
  expect(eveCount).toBe(3);
});
