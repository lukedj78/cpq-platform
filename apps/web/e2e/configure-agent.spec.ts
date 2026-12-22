import { configuratorService, modelService } from "@cpq-platform/services";
import { expect, test } from "@playwright/test";
import { boardDb, ownerContext, seedTeam } from "./boards/fixture";
import { type AgentBridge, act, newOrganization } from "./helpers";

// The bridge, not the 3D: without WebGL the page draws in 2D, and a CI machine keeps up.
test.use({ launchOptions: { args: ["--disable-3d-apis"] } });

type AgentWindow = Window & { cpqAgent?: AgentBridge; kept?: AgentBridge; webmcp: string[] };

const words = (seen: unknown) => JSON.stringify(seen);

/**
 * ADR 0019, inside the app: an agent configures for the seller on the configurator's page and nowhere else, never sees
 * the app's menu, organization or account, and leaves saving and quoting to the seller.
 */
test("the bridge configures a product, keeps off the app's frame and goes off with the page", async ({ page }) => {
  // A browser with WebMCP: the tools registered, by name, for as long as their signal lasts.
  await page.addInitScript(() => {
    const w = window as unknown as AgentWindow;
    w.webmcp = [];
    Object.defineProperty(document, "modelContext", {
      value: {
        registerTool: async (tool: { name: string }, { signal }: { signal: AbortSignal }) => {
          w.webmcp.push(tool.name);
          signal.addEventListener("abort", () => {
            w.webmcp = w.webmcp.filter((n) => n !== tool.name);
          });
        },
      },
    });
  });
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
  await page.goto("/it/app/configure");
  expect(await page.evaluate(() => "cpqAgent" in window)).toBe(false);
  await page.goto(`/it/app/configure/${product.id}`);
  await page.waitForFunction(() => (window as unknown as AgentWindow).webmcp.length === 3);

  // It chooses across the steps, and reads the price the seller sees.
  const done = await act(
    page,
    { ref: "Tipologia", action: "setValue", args: ["Due ante"] },
    { ref: "Profilo", action: "setValue", args: ["PVC 82 mm"] },
    { ref: "Larghezza (mm)", action: "setValue", args: ["1200"] },
    { ref: "Altezza (mm)", action: "setValue", args: ["1400"] },
    { ref: "Zanzariera", action: "setChecked", args: [true] },
    { ref: "Tipo di zanzariera", action: "setValue", args: ["Plissé"] },
  );
  expect(done.error).toBeUndefined();
  const price = done.facts.price?.value as { amount: string; currency: string; vatIncluded: boolean };
  expect(price).toMatchObject({ currency: "EUR", vatIncluded: false });
  await expect(page.getByRole("complementary", { name: "Preventivo" })).toContainText(price.amount.replace(".", ","));

  // A measure past its limit is told as such, and costs no choice (780 mm on two sashes).
  const narrow = await act(page, { ref: "Larghezza (mm)", action: "setValue", args: ["780"] });
  expect(narrow.facts.price?.value).toMatchObject({ amount: null, reason: "Larghezza (mm) è oltre il limite." });
  const wide = await act(
    page,
    { ref: "Larghezza (mm)", action: "setValue", args: ["1200"] },
    { ref: "Tipologia", action: "expect", args: ["due_ante"] },
  );
  expect(wide.error).toBeUndefined();
  expect(wide.facts.price?.value).toEqual(price);

  // Digits typed on the way to a number past its limit are nobody's choice: the price stays what it was.
  await act(page, { ref: "Tipologia", action: "setValue", args: ["Due ante"] });
  const quantity = page.getByRole("textbox", { name: "Quantità" });
  await page
    .getByRole("button", { name: /Misure/ })
    .first()
    .click();
  await quantity.click();
  await quantity.pressSequentially("1000");
  await quantity.blur();
  await expect(page.getByRole("alert").filter({ hasText: "500" })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Preventivo" })).toContainText(price.amount.replace(".", ","));
  await quantity.fill("");
  await quantity.blur();

  // Every material has its price at once, and a large window too, the safety glass proposed.
  // The PVC profile chosen before gives way only once what changes has been seen.
  expect((await act(page, { ref: "Materiale", action: "setValue", args: ["Alluminio"] })).ok).toBe(false);
  const other = await act(page, { ref: "Accetta le modifiche", action: "press" });
  expect(other.facts.price?.value).toMatchObject({ amount: expect.any(String) });
  const large = await act(
    page,
    { ref: "Profilo", action: "setValue", args: ["Alluminio 75 mm"] },
    { ref: "Larghezza (mm)", action: "setValue", args: ["1500"] },
    { ref: "Altezza (mm)", action: "setValue", args: ["2700"] },
  );
  expect(large.error).toBeUndefined();
  expect(large.facts.price?.value).toMatchObject({ amount: expect.any(String) });

  // Saving and quoting need the seller, from the bar and from the price's panel.
  for (const name of ["Salva configurazione", "Aggiungi al preventivo"]) {
    const r = await act(page, { ref: name, action: "press" });
    expect(r.ok).toBe(false);
    expect(r.error?.message).toMatch(/needs a person/i);
  }

  // The frame is not there for it, not even with its menus open.
  const frame = /Serramenti Bianchi|Preventivi|Configurazioni|Impostazioni|Esci|Lingua|Tema/;
  const seen = async () =>
    words(
      await page.evaluate(async () => {
        const a = (window as unknown as AgentWindow).cpqAgent as AgentBridge;
        return [a.snapshot(), await a.query({ closed: true })];
      }),
    );
  expect(await seen()).not.toMatch(frame);
  const account = page.getByRole("button", { name: "Il tuo account", exact: true });
  await account.click();
  await expect(page.getByRole("menu").first()).toBeVisible();
  expect(await seen()).not.toMatch(frame);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  for (const ref of ["Il tuo account", "Serramenti Bianchi", "Esci"])
    expect((await act(page, { ref, action: "press" })).ok).toBe(false);

  // Off with the page: gone from the window and from WebMCP, and one kept hold of answers no more.
  await page.evaluate(() => {
    const w = window as unknown as AgentWindow;
    w.kept = w.cpqAgent;
  });
  await page.getByRole("link", { name: "Preventivi" }).click();
  await page.waitForURL(/\/app\/quotes/);
  await page.waitForFunction(() => !("cpqAgent" in window));
  const after = await page.evaluate(async () => {
    const w = window as unknown as AgentWindow;
    const said = await (w.kept as AgentBridge).act({ steps: [] }).then(
      () => "answered",
      (e: Error) => e.message,
    );
    return { here: "cpqAgent" in window, webmcp: w.webmcp, said };
  });
  expect(after).toEqual({ here: false, webmcp: [], said: "The bridge is off: its page is closed." });
});
