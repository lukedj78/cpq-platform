/**
 * Renders the built screens with the boards' data, desktop (1440×900) and phone (390×844), into
 * BOARDS_OUT (default /tmp/boards), for `board_check.py record`. Runs only with BOARDS=1:
 *   BOARDS=1 pnpm --filter @cpq-platform/web e2e e2e/boards
 */

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { schema } from "@cpq-platform/db";
import { brandService, configuratorService, eveRunsService, modelService, quoteService } from "@cpq-platform/services";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { desc, eq, isNotNull } from "drizzle-orm";
import { breakPasskeys, newOrganization, signIn, uniqueEmail } from "../helpers";
import { boardConfiguration, boardConversation } from "./eve-stream";
import {
  boardDb,
  holdColours,
  ownerContext,
  seedAgents,
  seedAiReview,
  seedApiKeys,
  seedArchive,
  seedArchivedProduct,
  seedAudit,
  seedCatalog,
  seedCompareGraph,
  seedConfigurations,
  seedConfigurator,
  seedConfigurator3d,
  seedCustomers,
  seedDataTables,
  seedDependencies,
  seedDeprecatedHistory,
  seedDeprecateVersion,
  seedDiscardDraft,
  seedDrawing,
  seedFailedDelivery,
  seedHome,
  seedInstalledPack,
  seedInterview,
  seedInvitation,
  seedMember,
  seedMembers,
  seedNotifications,
  seedOrganizationData,
  seedPackUpdate,
  seedPriceLists,
  seedProfile,
  seedProposedTests,
  seedPublishVersion,
  seedQuestions,
  seedQuote,
  seedQuotePositions,
  seedQuoteRevisions,
  seedQuotes,
  seedReviews,
  seedRuleBuilder,
  seedSearch,
  seedSimulate,
  seedSiteRequests,
  seedSources,
  seedTeam,
  seedTestRuns,
  seedVersionCompare,
  seedWebhooks,
  seedWidget,
  widgetBoardPergola,
  withPriceList,
} from "./fixture";
import {
  clearSettings,
  limitPack,
  MARCO,
  onlyBuiltInPacks,
  PREFIX,
  publishPackCorrection,
  seedConsoleDay,
  seedGeneral,
  seedMaintenance,
  seedPackCorrection,
  seedPacks,
  seedPlatform,
  seedSettings,
  seedSupportAccesses,
  seedTenantProfiles,
} from "./platform";

const out = process.env.BOARDS_OUT ?? "/tmp/boards";
const sizes = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } } as const;

test.skip(!process.env.BOARDS, "board captures run only with BOARDS=1");
// The boards are still pictures: no entrance animations, or a card caught mid-rise moves a pixel between runs.
test.use({ reducedMotion: "reduce" });

/** `prepare`: what a person does on the page before the board's moment (fill a field, go to a step). */
/**
 * The page answers: React has taken over the server's markup. Before that a phone still has the computer's parts
 * (`useIsMobile` says so only in the browser), and on a busy machine the network is idle first.
 */
async function hydrated(page: Page) {
  await page.waitForFunction(() => {
    const parts = [...document.querySelectorAll("main, main *, button")];
    // A plain HTML page (the demo site) has no React of its own to wait for.
    const react = document.querySelector("script[src*='/_next/']");
    return (
      !react || parts.length === 0 || parts.some((el) => Object.keys(el).some((k) => k.startsWith("__reactFiber$")))
    );
  });
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
}

async function shoot(page: Page, id: string, path: string, prepare?: (page: Page, variant: string) => Promise<void>) {
  for (const [variant, size] of Object.entries(sizes)) {
    await page.setViewportSize(size);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await hydrated(page);
    if (prepare) await prepare(page, variant);
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.mouse.move(0, 0);
    await page.screenshot({ path: `${out}/${id}-${variant}.png` });
    await pageFacts(page, `${out}/${id}-${variant}.page.json`);
  }
}

/**
 * What the board needs to know about the page beside its picture: the controls it shows off («In arrivo»),
 * which the board draws faded, and the sidebar's counts, which follow the data each screen seeds.
 * The wireframe generator reads them (docs/wireframes/generator/soon.py).
 */
async function pageFacts(page: Page, path: string) {
  const facts = await page.evaluate(() => ({
    soon: [...document.querySelectorAll<HTMLElement>("[aria-disabled='true']")]
      .filter((el) => el.offsetParent !== null)
      .map((el) => (el.getAttribute("aria-label") ?? el.textContent ?? "").replace(/\s+/g, " ").trim()),
    counts: Object.fromEntries(
      [...document.querySelectorAll<HTMLElement>("[data-sidebar='menu-badge']")]
        .filter((el) => el.offsetParent !== null)
        .map((el) => [
          el.previousElementSibling?.querySelector(":scope > span")?.textContent?.trim() ?? "",
          el.textContent?.trim() ?? "",
        ]),
    ),
  }));
  writeFileSync(path, `${JSON.stringify(facts, null, 2)}\n`);
}

test("sign-in (B1, Z11)", async ({ browser }) => {
  for (const [id, passkeys] of [
    ["B1", true],
    ["Z11", false],
  ] as const) {
    for (const [variant, size] of Object.entries(sizes)) {
      const page = await browser.newPage({ viewport: size });
      // Z11 is the browser without passkeys.
      if (!passkeys) await page.addInitScript(() => Reflect.deleteProperty(window, "PublicKeyCredential"));
      await page.goto("/it/sign-in");
      await page.waitForLoadState("networkidle");
      await page.getByLabel("Email di lavoro").fill("luca@auroratende.it");
      // The board draws no focus ring on the field.
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
      await page.mouse.move(0, 0);
      await page.screenshot({ path: `${out}/${id}-${variant}.png` });
      await page.close();
    }
  }
});

test("archiving a configurator (D47, D43 Ar)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await seedArchive(db, ctx, await seedTeam(db, ctx));
  const open = (line: string, action: string) => async (p: Page) => {
    await p
      .getByRole("button", { name: `Altre azioni per ${line}` })
      .filter({ visible: true })
      .click();
    await p.getByRole("menuitem", { name: action }).click();
    await p.getByRole("alertdialog").waitFor();
    await p.waitForTimeout(700);
  };
  await shoot(page, "D47", "/it/app/configurators", open("Pergole", "Archivia"));
  await shoot(page, "D47-E", "/it/app/configurators", open("Su misura", "Elimina"));
  await shoot(page, "D43-Ar", "/it/app/configurators/archived");
});

test("a new passkey, the way back in and the pages in place of another (B8, B9, Z2, Z6, Z7, Z8)", async ({ page }) => {
  await shoot(page, "B9", "/it/sign-in/recover", async (p) => {
    await p.getByLabel("Email di lavoro").fill("luca@auroratende.it");
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  });
  await shoot(page, "Z6", "/it/offline");
  await shoot(page, "Z7", "/it/expired");
  await shoot(page, "Z8", "/it/rate-limited?wait=30");
  await newOrganization(page, "Aurora Tende e Pergole");
  await shoot(page, "B8", "/it/onboarding/passkey");
  // Z2: a page that breaks while it is drawn.
  await page.addInitScript(breakPasskeys);
  await shoot(page, "Z2", "/it/sign-in");
});

test("the session that ended under the page (Z9)", async ({ page }) => {
  await newOrganization(page, "Aurora Tende e Pergole");
  await shoot(page, "Z9", "/it/app/quotes", async (p) => {
    await p.route("**/api/auth/get-session", (route) => route.fulfill({ json: null }));
    await p.evaluate(() => window.dispatchEvent(new Event("focus")));
    await p.getByRole("dialog").getByText("La sessione è scaduta").waitFor();
    // The board draws no focus ring on the first answer.
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await p.waitForTimeout(700);
  });
});

test("the invitation, opened from its link (B4)", async ({ page, browser }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const id = await seedInvitation(boardDb(), await ownerContext(boardDb(), email));
  const invited = await browser.newPage();
  await shoot(invited, "B4", `/it/invite/${id}`, async (p) => {
    await p.getByLabel("Nome e cognome").fill("Marco Bianchi");
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  });
  await invited.close();
});

/** The public site's boards are the whole page, drawn as tall as it is (docs/wireframes/png), the cookie notice read. */
const site = {
  A1: "/it",
  A2: "/it/demo",
  A3: "/it/legal/privacy",
  A6: "/it/product",
  A7: "/it/industries/tende-pergole",
  A9: "/it/trust",
  A10: "/it/contact",
} as const;

/** The boards draw the form filled in by Marta Ferri, the box ticked, the focus off the fields. */
async function fillSiteForm(page: Page, id: "A2" | "A10") {
  await page.getByLabel("Nome e cognome").fill("Marta Ferri");
  await page.getByLabel("Email di lavoro").fill("marta.ferri@auroratende.it");
  await page.getByLabel("Azienda").fill("Aurora Tende e Pergole");
  if (id === "A2") {
    await page.getByLabel("Settore").selectOption("awnings");
    await page.getByLabel("Quanti prodotti configurabili?").selectOption("some");
  }
  await page.getByRole("checkbox", { name: /informativa privacy/ }).click();
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  // Past the select's own motion, which reduced motion leaves out only in part.
  await page.waitForTimeout(600);
}

test("the public site, whole pages (A1-A3, A6, A7, A9, A10)", async ({ browser }) => {
  for (const [id, path] of Object.entries(site)) {
    for (const [variant, size] of Object.entries(sizes)) {
      const page = await browser.newPage({ viewport: size, reducedMotion: "reduce" });
      await page.addInitScript(() => localStorage.setItem("cookie-notice-read", "1"));
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await hydrated(page);
      if (id === "A2" || id === "A10") await fillSiteForm(page, id);
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
      await page.screenshot({ path: `${out}/${id}-${variant}.png`, fullPage: true });
      await page.close();
    }
  }
});

test("the live widget's page, whole (A8)", async ({ browser }) => {
  // Valbrina, the made-up company of the demo, with its window on the widget.
  execFileSync(process.execPath, [
    "--experimental-transform-types",
    fileURLToPath(new URL("../../../../packages/services/scripts/seed-valbrina.ts", import.meta.url)),
  ]);
  for (const [variant, size] of Object.entries(sizes)) {
    const page = await browser.newPage({ viewport: size, reducedMotion: "reduce" });
    await page.addInitScript(() => localStorage.setItem("cookie-notice-read", "1"));
    await page.goto("/it/demo/widget");
    const frame = await (await page.waitForSelector("iframe", { timeout: 60_000 })).contentFrame();
    if (!frame) throw new Error("no widget frame");
    await frame.locator("canvas").first().waitFor({ timeout: 60_000 });
    await frame.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    // The window's textures and light come after its canvas.
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(4_000);
    await page.screenshot({ path: `${out}/A8-${variant}.png`, fullPage: true });
    await page.close();
  }
});

test("the cookie notice on a first visit (A11)", async ({ page }) => {
  await shoot(page, "A11", "/it", async (p) => {
    await p.getByRole("region", { name: "Cookie" }).waitFor();
  });
});

test("the missing page (Z1)", async ({ page }) => {
  await shoot(page, "Z1", "/it/questa-pagina-non-esiste");
});

test("screens with the boards' data", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await seedTeam(db, ctx);
  await seedCatalog(db, ctx);
  // To measure a screen by hand afterwards, signed in as this owner.
  if (process.env.BOARDS_STATE) await page.context().storageState({ path: process.env.BOARDS_STATE });
  await shoot(page, "D43", "/it/app/configurators");
  await shoot(page, "D1", "/it/app/products");
  const products = await modelService.listProductSummaries(db, ctx);
  const pergola = products.find((p) => p.key === "pb_300");
  if (!pergola) throw new Error("PB-300 is not in the catalogue");
  await shoot(page, "D2", `/it/app/products/${pergola.id}`);
  await shoot(page, "D22", `/it/app/products/${pergola.id}/settings`);
});

test("the 2D drawing (D20)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await seedTeam(db, ctx);
  const line = await configuratorService.create(db, ctx, { name: "Pergole", sector: null });
  const product = await modelService.createFromPack(db, ctx, {
    configuratorId: line.id,
    packId: "tende-pergole/pb_300",
  });
  await seedDrawing(db, ctx, product.id);
  await shoot(page, "D20", `/it/app/products/${product.id}/drawing`, async (p) => {
    await p.getByLabel("Configurazione di prova").selectOption({ label: "4.000 × 3.500 · montante centrale" });
    await p.waitForTimeout(500);
  });
});

test("archiving a product (D1 Ar)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  await seedCatalog(db, ctx);
  await seedArchivedProduct(db, ctx, team);
  await shoot(page, "D1-Ar", "/it/app/products/archived");
});

test("the home with the boards' data (C1)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await seedTeam(db, ctx);
  await seedHome(db, ctx);
  await shoot(page, "C1", "/it/app");
});

test("the reviews queue (K5)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  await seedReviews(db, ctx, team);
  await shoot(page, "K5", "/it/app/reviews");
});

test("the maintenance page a tenant sees (Z5)", async ({ page }) => {
  await newOrganization(page, "Aurora Tende e Pergole");
  await seedMaintenance(boardDb());
  try {
    await shoot(page, "Z5", "/it/app");
  } finally {
    await clearSettings(boardDb(), "maintenance");
  }
});

test("products to configure with the boards' data (G18)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await seedTeam(db, ctx);
  await seedCatalog(db, ctx, { bulk: false });
  await shoot(page, "G18", "/it/app/configure");
});

test("the configurator (G27)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  const product = await seedConfigurator3d(db, ctx, team);
  await shoot(page, "G27", `/it/app/configure/${product.id}`, async (p) => {
    await p.getByRole("textbox", { name: "Larghezza" }).fill("4000");
    await p.getByRole("textbox", { name: "Profondità" }).fill("3500");
    await p.getByRole("button", { name: "Avanti" }).filter({ visible: true }).click();
    await p.getByRole("radio", { name: /^Autoportante/ }).click();
    await p.locator('[data-slot="viewer-3d"][data-status="ready"]').waitFor();
    // The outline of what the last choice changed fades; the board shows the product alone.
    await p.waitForTimeout(4500);
  });
});

test("eve beside the configurator, a proposal to apply (G9)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  const product = await seedConfigurator3d(db, ctx, team);
  // The board's conversation in place of the agent's (boards/eve-stream.ts); the panel resumes it as it would a real one.
  await page.addInitScript(
    (key) => window.sessionStorage.setItem(key, "session_board_g9"),
    `eve-session:${ctx.organizationId}`,
  );
  const stream = boardConfiguration(product.id);
  await page.route("**/eve/v1/session/session_board_g9/stream**", (route) =>
    route.fulfill({
      status: 200,
      headers: {
        "content-type": "application/x-ndjson; charset=utf-8",
        "x-eve-session-id": "session_board_g9",
        "x-eve-stream-format": "ndjson",
        "x-eve-stream-tail-index": String(stream.tail),
        "x-eve-stream-version": "27",
      },
      body: stream.body,
    }),
  );
  await page.setViewportSize(sizes.desktop);
  await page.goto(`/it/app/configure/${product.id}`);
  await page.waitForLoadState("networkidle");
  await hydrated(page);
  await page.getByRole("textbox", { name: "Larghezza" }).fill("4000");
  await page.getByRole("textbox", { name: "Profondità" }).fill("3500");
  await page.getByRole("button", { name: "Avanti" }).filter({ visible: true }).click();
  await page.getByRole("radio", { name: /^Autoportante/ }).click();
  await page.getByRole("button", { name: "Chiedi a eve" }).click();
  await page.getByTestId("eve-configuration").waitFor();
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.mouse.move(0, 0);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/G9-desktop.png` });
  await pageFacts(page, `${out}/G9-desktop.page.json`);
});

test("sales lists with the boards' data (G1)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  // G1's board names the pergola short.
  await seedCatalog(db, ctx, { bulk: false, names: { pb_300: "Pergola PB-300" }, model: withPriceList });
  await seedConfigurations(db, ctx, team);
  await shoot(page, "G1", "/it/app/configurations");
});

test("quotes with the boards' data (G5)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  await seedCatalog(db, ctx, { bulk: false });
  await seedQuotes(db, ctx, team);
  await shoot(page, "G5", "/it/app/quotes");
});

test("a quote with several positions (G13)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const quote = await seedQuotePositions(db, ctx, await seedTeam(db, ctx));
  await shoot(page, "G13", `/it/app/quotes/${quote.id}/edit`);
});

test("a quote's revisions (G16)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const quote = await seedQuoteRevisions(db, ctx, await seedTeam(db, ctx));
  await shoot(page, "G16", `/it/app/quotes/${quote.id}/revisions`);
});

test("a quote with the boards' data (G4)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  const quote = await seedQuote(db, ctx, team);
  await shoot(page, "G4", `/it/app/quotes/${quote.id}`);
  // G15: «Invia» with the board's addresses and message; on a phone the bar's «Invia» opens it as a drawer.
  await shoot(page, "G15", `/it/app/quotes/${quote.id}`, async (p, variant) => {
    if (variant === "desktop") {
      await p.getByLabel("A", { exact: true }).fill("ufficio@bianchicostruzioni.it");
      await p.getByRole("button", { name: "Invia" }).click();
      await p.getByRole("dialog").getByLabel("Cc").fill("giulia@auroratende.it");
      await p
        .getByRole("dialog")
        .getByLabel("Messaggio")
        .fill("Buongiorno, in allegato il preventivo per le tre posizioni concordate in sopralluogo…");
    } else {
      await p.getByRole("button", { name: "Invia" }).click();
      await p.getByRole("dialog").getByLabel("A", { exact: true }).fill("ufficio@bianchicostruzioni.it");
    }
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await p.waitForTimeout(400);
  });
  // G4 Sp: sent, waiting for the answer; on a phone the bar records it (the desktop shot is not compared).
  await quoteService.record(db, ctx, quote.id, "sent");
  await shoot(page, "G4-Sp", `/it/app/quotes/${quote.id}`);
});

test("customers with the boards' data (G6, G7, G17)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  // G6 E: nobody yet.
  await shoot(page, "G6-E", "/it/app/customers");
  await seedCatalog(db, ctx, { bulk: false });
  await seedCustomers(db, ctx, team, "G6");
  await shoot(page, "G6", "/it/app/customers");
  // G17: a new company, as the board fills it; G17 Er with the VAT number cut short.
  for (const [id, vat] of [
    ["G17", "IT01987650163"],
    ["G17-Er", "IT0198765"],
  ] as const)
    await shoot(page, id, "/it/app/customers", async (p, variant) => {
      await p.getByRole("button", { name: "Nuovo cliente" }).last().click();
      const d = p.getByRole("dialog");
      await d.getByLabel("Ragione sociale").fill("Studio Verdi Architetti");
      await d.getByLabel("Partita IVA").fill(vat);
      if (variant === "desktop") {
        await d.getByLabel("Email").fill("info@studioverdi.it");
        await d.getByLabel("Telefono").fill("02 555 0101");
        await d.getByLabel("CAP").fill("20121");
      }
      if (id === "G17-Er") {
        await d.getByRole("button", { name: "Crea cliente" }).click();
        await expect(d.getByText(/partita IVA/i).last()).toBeVisible();
      }
      await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await p.waitForTimeout(400);
    });
});

test("a customer with the boards' data (G7)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  await seedCatalog(db, ctx, { bulk: false });
  const id = await seedCustomers(db, ctx, team, "G7");
  await shoot(page, "G7", `/it/app/customers/${id}`);
});

test("data tables with the boards' data (D18, D29)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await shoot(page, "D18-E", "/it/app/tables");
  await seedCatalog(db, ctx, { bulk: false, model: holdColours });
  await seedDataTables(db, ctx);
  await shoot(page, "D18", "/it/app/tables");
});

test("importing a data table from Excel (D19)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await seedCatalog(db, ctx, { bulk: false });
  await seedDataTables(db, ctx);
  const file = fileURLToPath(new URL("../files/profili_2027.xlsx", import.meta.url));
  // The fields are named on a computer; a phone shows what the sheet's headers suggest.
  await shoot(page, "D19", "/it/app/tables/import", async (p, variant) => {
    await p.locator("input[type=file]").setInputFiles(file);
    if (variant !== "desktop") return void (await p.getByRole("button", { name: "Importa 46" }).waitFor());
    await p.getByLabel("Campo per «Descrizione»").fill("nome");
    await p.getByLabel("Campo per «Costo €/m»").fill("costo_eur_m");
    await p.getByRole("button", { name: /Salta 2 righe e importa 46/ }).waitFor();
  });
});

test("a data table with the boards' data (D29)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await seedCatalog(db, ctx, { bulk: false, model: holdColours });
  const ids = await seedDataTables(db, ctx, { rows: "board" });
  await shoot(page, "D29", `/it/app/tables/${ids.colori_ral}`);
});

// D30 and D31 are dated in 2027: run these two under faketime "2027-01-15 09:00:00". The browser is an Italian
// one, as the boards' people are: a date field reads gg/mm/aaaa.
test.describe("price lists", () => {
  test.use({ locale: "it-IT" });

  test("price lists with the boards' data (D30)", async ({ page }) => {
    const email = await newOrganization(page, "Aurora Tende e Pergole");
    const db = boardDb();
    const ctx = await ownerContext(db, email);
    await shoot(page, "D30-E", "/it/app/price-lists");
    await seedCatalog(db, ctx, { bulk: false });
    await seedPriceLists(db, ctx, await seedTeam(db, ctx));
    await shoot(page, "D30", "/it/app/price-lists");
  });

  test("a price list with the boards' data (D31)", async ({ page }) => {
    const email = await newOrganization(page, "Aurora Tende e Pergole");
    const db = boardDb();
    const ctx = await ownerContext(db, email);
    const id = await seedPriceLists(db, ctx, await seedTeam(db, ctx), { trial: true });
    await shoot(page, "D31", `/it/app/price-lists/${id}`);
  });
});

test("members and invitations with the boards' data (C2)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  await seedMembers(db, await ownerContext(db, email));
  await shoot(page, "C2", "/it/app/settings/members");
});

test("the activity register with the boards' data (C7, C29)", async ({ page, browser }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const event = await seedAudit(db, await ownerContext(db, email));
  // The sheet opens on its change, which draws no focus ring on the board.
  const blur = (p: Page) => p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await shoot(page, "C7", "/it/app/settings/audit");
  await shoot(page, "C29", `/it/app/settings/audit?event=${event}`, blur);
  // The phone board of C7 lists four entries: another organization with those.
  const phone = await browser.newPage();
  const other = await newOrganization(phone, "Aurora Tende e Pergole");
  await seedAudit(db, await ownerContext(db, other), { phone: true });
  await phone.setViewportSize(sizes.phone);
  await phone.goto("/it/app/settings/audit");
  await phone.waitForLoadState("networkidle");
  await phone.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await phone.mouse.move(0, 0);
  await phone.screenshot({ path: `${out}/C7-phone.png` });
  await phone.close();
});

/** The boards draw an email as a mail client shows it: subject and sender on top, the message below. */
async function shootEmail(
  id: string,
  mail: { subject: string; from: string; to: string; html: string },
  shared: Browser,
) {
  // A browser of its own: the one the other screens share is by now some thirty tests old, 3D scenes included, and
  // Chromium has answered «Unable to capture screenshot» here.
  const browser = await shared.browserType().launch();
  const fonts = createRequire(fileURLToPath(new URL("../../../../packages/ui/package.json", import.meta.url)));
  const face = (family: string, file: string) =>
    `@font-face{font-family:'${family}';font-weight:100 900;src:url(data:font/woff2;base64,${readFileSync(fonts.resolve(file)).toString("base64")}) format('woff2')}`;
  const css =
    face("Geist", "@fontsource-variable/geist/files/geist-latin-wght-normal.woff2") +
    face("Geist Mono", "@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2");
  const html = mail.html.replace("</head>", `<style>${css}</style></head>`);
  const attr = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
  for (const [variant, size] of Object.entries(sizes)) {
    const page = await browser.newPage({ viewport: size });
    const width = variant === "desktop" ? 640 : size.width;
    await page.setContent(
      `<!doctype html><html><head><style>${css}body{margin:0;background:#EEF1F5;font-family:Geist,sans-serif;color:#0B1D33}</style></head><body>` +
        `<div style="width:${width}px;height:${size.height}px;display:flex;flex-direction:column">` +
        `<div style="padding:16px 20px;border-bottom:1px solid #E3E8EF;background:#fff;display:flex;flex-direction:column;gap:4px">` +
        `<div style="font-size:16px;font-weight:500;line-height:1.5">${attr(mail.subject)}</div>` +
        `<div style="font-size:12px;line-height:1.5;color:#5B6B7F">Da ${attr(mail.from)} · a ${attr(mail.to)}</div></div>` +
        `<iframe title="email" srcdoc="${attr(html)}" style="flex:1;border:0;width:100%"></iframe></div></body></html>`,
    );
    await page.frameLocator("iframe").locator("body").waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(100);
    await page.screenshot({ path: `${out}/${id}-${variant}.png` });
    await page.close();
  }
  await browser.close();
}

test("the invitation email (M2)", async ({ browser }) => {
  // React Email renders under vitest, in the email package: Playwright's JSX transform can't render it.
  execFileSync("pnpm", ["--filter", "@cpq-platform/email", "exec", "vitest", "run", "test/boards.test.tsx"], {
    env: { ...process.env, BOARDS: "1", BOARDS_OUT: out },
    stdio: "inherit",
  });
  const mail = JSON.parse(readFileSync(`${out}/M2.email.json`, "utf8")) as {
    subject: string;
    to: string;
    html: string;
  };
  await shootEmail("M2", { ...mail, from: "CPQ Platform <no-reply@auroratende.it>" }, browser);
});

test("the quote email (M3)", async ({ browser }) => {
  execFileSync("pnpm", ["--filter", "@cpq-platform/email", "exec", "vitest", "run", "test/boards.test.tsx"], {
    env: { ...process.env, BOARDS: "1", BOARDS_OUT: out },
    stdio: "inherit",
  });
  const mail = JSON.parse(readFileSync(`${out}/M3.email.json`, "utf8")) as {
    subject: string;
    to: string;
    html: string;
  };
  await shootEmail("M3", { ...mail, from: "Sara Russo · Aurora Tende e Pergole" }, browser);
});

test("the website request email (M4)", async ({ browser }) => {
  execFileSync("pnpm", ["--filter", "@cpq-platform/email", "exec", "vitest", "run", "test/boards.test.tsx"], {
    env: { ...process.env, BOARDS: "1", BOARDS_OUT: out },
    stdio: "inherit",
  });
  const mail = JSON.parse(readFileSync(`${out}/M4.email.json`, "utf8")) as {
    subject: string;
    to: string;
    html: string;
  };
  await shootEmail("M4", { ...mail, from: "CPQ Platform <no-reply@auroratende.it>" }, browser);
});

test("the website request confirmation email (M8)", async ({ browser }) => {
  execFileSync("pnpm", ["--filter", "@cpq-platform/email", "exec", "vitest", "run", "test/boards.test.tsx"], {
    env: { ...process.env, BOARDS: "1", BOARDS_OUT: out },
    stdio: "inherit",
  });
  const mail = JSON.parse(readFileSync(`${out}/M8.email.json`, "utf8")) as {
    subject: string;
    to: string;
    html: string;
  };
  await shootEmail("M8", { ...mail, from: "Aurora Tende e Pergole" }, browser);
});

test("the emails about a change in the organization (M5, M6, M7, M9, M10, M15, M16)", async ({ browser }) => {
  execFileSync("pnpm", ["--filter", "@cpq-platform/email", "exec", "vitest", "run", "test/boards.test.tsx"], {
    env: { ...process.env, BOARDS: "1", BOARDS_OUT: out },
    stdio: "inherit",
  });
  for (const id of ["M5", "M6", "M7", "M9", "M10", "M15", "M16"]) {
    const mail = JSON.parse(readFileSync(`${out}/${id}.email.json`, "utf8")) as {
      subject: string;
      to: string;
      html: string;
    };
    await shootEmail(id, { ...mail, from: "CPQ Platform <no-reply@auroratende.it>" }, browser);
  }
});

test("onboarding: create the organization, then choose an industry pack (B5, B11)", async ({ page }) => {
  await signIn(page, uniqueEmail("owner"));
  await page.waitForURL(/onboarding/);
  // B5: the form filled in as on the board, the focus off the fields.
  await shoot(page, "B5", "/it/onboarding", async (p) => {
    await p.getByLabel("Nome dell'azienda").fill("Aurora Tende e Pergole");
    await p.getByLabel("Indirizzo").fill("aurora-tende");
    await p.getByText("Crea la tua organizzazione").click();
  });
  await page.getByLabel("Nome dell'azienda").fill("Aurora Tende e Pergole");
  await page.getByLabel("Indirizzo").fill(`aurora-${Date.now()}`);
  await page.getByRole("button", { name: "Continua" }).click();
  await page.waitForURL(/onboarding\/pack/);
  const reopen = await onlyBuiltInPacks(boardDb());
  // The first pack is chosen as the page opens, as on the board.
  await shoot(page, "B11", "/it/onboarding/pack");
  await reopen();
});

test("console with the boards' platform", async ({ page }) => {
  const email = uniqueEmail("operator");
  await signIn(page, email);
  await page.waitForURL(/onboarding/);
  await seedPlatform(boardDb(), email);
  await shoot(page, "P16", "/it/platform/users");
  await shoot(page, "P17", `/it/platform/users/${MARCO}`);
  // P18: the block's dialog over P17, its reason written.
  for (const [variant, size] of Object.entries(sizes)) {
    await page.setViewportSize(size);
    await page.goto(`/it/platform/users/${MARCO}`);
    await page.waitForLoadState("networkidle");
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.getByRole("button", { name: "Blocca", exact: true }).click();
    await page.getByLabel("Motivo").fill("Accessi sospetti da paesi diversi in un’ora");
    // A click on the dialog's words takes the focus off the fields: none draws its ring.
    await page.getByRole("alertdialog").getByText("Non potrà").click();
    await page.mouse.move(0, 0);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${out}/P18-${variant}.png` });
  }
  // P19: support access over P17, its reason written.
  const reason = "Ticket #491: Marco non vede la bozza #14 di PB-300";
  for (const [variant, size] of Object.entries(sizes)) {
    await page.setViewportSize(size);
    await page.goto(`/it/platform/users/${MARCO}`);
    await page.waitForLoadState("networkidle");
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.getByRole("button", { name: "Accedi come Marco" }).click();
    await page.getByLabel("Motivo").fill(reason);
    await page.getByRole("dialog").getByText("Compare nel").click();
    await page.mouse.move(0, 0);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${out}/P19-${variant}.png` });
  }
  // P20: the platform roles, read from the code, with the operators the platform has.
  await shoot(page, "P20", "/it/platform/roles");
  // P21: the general settings, as last saved by the operator.
  await seedSettings(boardDb(), "luca@[dominio]");
  await shoot(page, "P21", "/it/platform/settings");
  // P22: access and security, as on the board; then the defaults again, so sign-in stays open after it.
  await seedSettings(boardDb(), "luca@[dominio]", "security");
  // The board is 1020px tall on a computer: the whole form down to Salva.
  await shoot(page, "P22", "/it/platform/settings/security", async (p, variant) => {
    if (variant === "desktop") await p.setViewportSize({ width: 1440, height: 1020 });
  });
  await clearSettings(boardDb(), "security");
  // P23: the platform's emails, as on the board; the keys are this environment's (no Resend key in a capture).
  await seedSettings(boardDb(), "luca@[dominio]", "email");
  await shoot(page, "P23", "/it/platform/settings/email");
  await clearSettings(boardDb(), "email");
  // P24: the model eve uses and its budget, as last saved by the operator.
  await seedSettings(boardDb(), "luca@[dominio]", "ai");
  await shoot(page, "P24", "/it/platform/settings/ai", async (p, variant) => {
    if (variant === "desktop") await p.setViewportSize({ width: 1440, height: 1000 });
  });
  await clearSettings(boardDb(), "ai");
  // P25: what a new tenant starts with, as last saved by the operator.
  await seedSettings(boardDb(), "luca@[dominio]", "tenants");
  await shoot(page, "P25", "/it/platform/settings/tenants", async (p, variant) => {
    if (variant === "desktop") await p.setViewportSize({ width: 1440, height: 1000 });
  });
  await clearSettings(boardDb(), "tenants");
  // P26: maintenance off, its notice and window set for later.
  await seedSettings(boardDb(), "luca@[dominio]", "maintenance");
  await shoot(page, "P26", "/it/platform/settings/maintenance", async (p, variant) => {
    if (variant === "desktop") await p.setViewportSize({ width: 1440, height: 1100 });
  });
  await clearSettings(boardDb(), "maintenance");
  // Z13: the operator inside Marco's account, on the products page of his tenant (board D1's catalogue).
  const db = boardDb();
  const aurora = { organizationId: `${PREFIX}aurora`, userId: MARCO, role: "owner", channel: "ui" } as const;
  // The tenant keeps its catalogue between runs (seedPlatform drops people and tenants, not their models).
  if ((await modelService.listProductSummaries(db, aurora)).length === 0) await seedCatalog(db, aurora);
  await page.setViewportSize(sizes.desktop);
  await page.goto(`/it/platform/users/${MARCO}`);
  await page.getByRole("button", { name: "Accedi come Marco" }).click();
  await page.getByLabel("Motivo").fill(reason);
  await page.getByRole("button", { name: "Accedi per 30 minuti" }).click();
  await page.waitForURL(/\/app/);
  // The board's moment: 24 minutes left.
  await db
    .update(schema.session)
    .set({ expiresAt: new Date(Date.now() + 24 * 60_000 - 5_000) })
    .where(isNotNull(schema.session.impersonatedBy));
  await shoot(page, "Z13", "/it/app/products");
});

test("tenants in the console (P1, P2, P3, P4)", async ({ page }) => {
  const email = uniqueEmail("operator");
  await signIn(page, email);
  await page.waitForURL(/onboarding/);
  const db = boardDb();
  await seedPlatform(db, email);
  await seedPacks(db, "luca@[dominio]");
  const operator = await db.query.user.findFirst({ where: (u, { eq }) => eq(u.email, "luca@[dominio]") });
  await seedTenantProfiles(db, operator?.id ?? "");
  await seedSupportAccesses(db, operator?.id ?? "");
  await shoot(page, "P1", "/it/platform/tenants");
  await shoot(page, "P2", `/it/platform/tenants/${PREFIX}aurora`);
  await shoot(page, "P3", "/it/platform/tenants/new", async (p) => {
    await p.getByLabel("Nome dell’azienda").fill("Serramenti Ferri S.r.l.");
    await p.getByLabel("Email dell’owner").fill("anna@serramentiferri.it");
    if (await p.getByLabel("Indirizzo").isVisible()) await p.getByLabel("Indirizzo").fill("serramenti-ferri");
    // No field keeps the focus ring on the board.
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  });
  await shoot(page, "P4", "/it/platform/support");
});

test("the console's register, operators and emails (P8, P10, P12)", async ({ page }) => {
  const email = uniqueEmail("operator");
  await signIn(page, email);
  await page.waitForURL(/onboarding/);
  const db = boardDb();
  await seedPlatform(db, email);
  const operator = await db.query.user.findFirst({ where: (u, { eq }) => eq(u.email, "luca@[dominio]") });
  await seedConsoleDay(db, operator?.id ?? "");
  // The register keeps every other test's actions too, below the day's four.
  await shoot(page, "P8", "/it/platform/audit", async (p) => {
    await p.addStyleTag({
      content: "main tbody tr:nth-child(n+5),main li:nth-child(n+5),main a[href*='before=']{display:none}",
    });
  });
  await shoot(page, "P10", "/it/platform/operators");
  await shoot(page, "P12", "/it/platform/email");
});

test("a suspended organization (Z10)", async ({ page }) => {
  await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const [org] = await db
    .select({ id: schema.organization.id })
    .from(schema.organization)
    .where(eq(schema.organization.name, "Aurora Tende e Pergole"))
    .orderBy(desc(schema.organization.createdAt))
    .limit(1);
  await db.insert(schema.tenantProfiles).values({
    organizationId: org?.id ?? "",
    status: "suspended",
    suspendedReason: "Contratto scaduto",
    updatedBy: "board",
  });
  await seedGeneral(db);
  try {
    await shoot(page, "Z10", "/it/app");
  } finally {
    await clearSettings(db, "general");
  }
});

test("industry packs with the boards' platform (P6, P9, P28, P29, P30)", async ({ page }) => {
  const email = uniqueEmail("operator");
  await signIn(page, email);
  await page.waitForURL(/onboarding/);
  const db = boardDb();
  await seedPlatform(db, email);
  const seeded = await seedPacks(db, "luca@[dominio]");
  await shoot(page, "P6", "/it/platform/packs");
  await shoot(page, "P9", "/it/platform/packs/serramenti");
  // P28's board is drawn taller than the screen: 1100 on desktop, 1440 on a phone.
  await shoot(page, "P28", "/it/platform/packs/biciclette/versions/1", async (p, variant) => {
    await p.setViewportSize(variant === "phone" ? { width: 390, height: 1440 } : { width: 1440, height: 1100 });
    await p.waitForLoadState("networkidle");
  });
  // P29: the publish dialog over v2's report, the two warnings confirmed.
  await seedPackCorrection(db, seeded);
  await shoot(page, "P29", "/it/platform/packs/biciclette/versions/2", async (p) => {
    await p.getByRole("button", { name: "Pubblica v2" }).first().click();
    await p.getByRole("alertdialog").getByRole("checkbox").click();
    // A click on the dialog's words takes the focus off the box: none draws its ring.
    await p.getByRole("alertdialog").getByText("Pubblicare Biciclette v2?").click();
    // Reaching the phone's bar scrolled the report: the board draws it from the top.
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(600);
  });
  // P30: the withdrawal of v2, once published, from its row on the pack's page.
  await publishPackCorrection(db, seeded);
  await shoot(page, "P30", "/it/platform/packs/biciclette", async (p, variant) => {
    if (variant === "phone") await p.getByRole("tab", { name: "Versioni" }).click();
    await p.getByRole("button", { name: "Ritira", exact: true }).click();
    await p.getByRole("alertdialog").getByText("Ritirare Biciclette v2?").click();
    await p.waitForTimeout(600);
  });
  // P31: Tende e pergole limited to two tenants, from the pack's Tenant tab.
  const restore = await limitPack(db, "luca@[dominio]", "tende-pergole", ["aurora", "ricci"]);
  await shoot(page, "P31", "/it/platform/packs/tende-pergole", async (p) => {
    await p.getByRole("tab", { name: "Tenant" }).click();
    await p.waitForTimeout(600);
  });
  await restore();
});

test("a product with a newer version of its pack (D45, D46)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  const product = await seedPackUpdate(db, ctx, team);
  await shoot(page, "D45", `/it/app/products/${product.id}`);
  await shoot(page, "D46", `/it/app/products/${product.id}/update`);
});

test("eve's proposals to review (F3)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  const product = await seedAiReview(db, ctx, team);
  await shoot(page, "F3", `/it/app/products/${product.id}/ai-review`, async (p, variant) => {
    if (variant === "desktop") await p.getByRole("button", { name: "listino_2027.pdf · p. 14" }).click();
  });
});

test("eve's questions and an interview (F4, F12)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  const product = await seedQuestions(db, ctx, team);
  // eve's panel is a desktop one: a phone shows the interview only.
  await shoot(page, "F4", `/it/app/products/${product.id}/editor`, async (p, variant) => {
    if (variant !== "desktop") return;
    await p.getByRole("button", { name: "Chiedi a eve" }).click();
    await p.getByRole("complementary", { name: "eve" }).getByText("Domande 2").click();
    await p.getByText("La profondità massima è 3.500 o 4.000 mm?").waitFor();
  });
  await seedInterview(db, ctx, product.id);
  await shoot(page, "F12", `/it/app/products/${product.id}/interview`);
});

test("the tests eve proposes (E5)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await seedTeam(db, ctx);
  const product = await seedProposedTests(db, ctx);
  await shoot(page, "E5", `/it/app/products/${product.id}?tab=tests`, async (p) => {
    await p.getByRole("button", { name: /^Proposte di eve/ }).click();
    await p.getByTestId("proposed-test").first().waitFor();
    // The sheet slides in over the page: the picture is of it at rest.
    await p.waitForTimeout(800);
  });
});

test("a product's sources and the upload dialog (F10, F2)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  const product = await seedSources(db, ctx, team);
  await shoot(page, "F10", `/it/app/products/${product.id}/sources`);
  // Board F2 stands over PB-300's editor. The board's three files, picked and ready: only their names, sizes and (for
  // a PDF) page objects count until «Carica e leggi».
  const file = (name: string, mimeType: string, mb: number, pages = 0) => {
    const buffer = Buffer.alloc(Math.round(mb * 1024 * 1024));
    buffer.write(`%PDF-1.4\n${"<< /Type /Page >>\n".repeat(pages)}`, "latin1");
    return { name, mimeType, buffer };
  };
  const pb300 = (await modelService.listProductSummaries(db, ctx)).find((p) => p.key === "pb_300");
  await shoot(page, "F2", `/it/app/products/${pb300?.id}/editor?upload`, async (p) => {
    await p.getByRole("dialog").waitFor();
    await p
      .locator("input[type=file]")
      .setInputFiles([
        file("listino_2027.pdf", "application/pdf", 3.2, 48),
        file("scheda_PA200.pdf", "application/pdf", 1.1, 12),
        file("foto_cantiere.jpg", "image/jpeg", 4.8),
      ]);
    await p.getByText("48 pagine").waitFor();
    // As after a click on «Carica»: the pointer's last press, so the first control shows no keyboard ring; then the
    // drawer's rise on a phone has ended.
    await p.getByRole("dialog").click({ position: { x: 4, y: 4 } });
    await p.waitForTimeout(700);
  });
});

test("the version history (D11)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  const product = await seedDeprecatedHistory(db, ctx, team);
  await shoot(page, "D11", `/it/app/products/${product.id}/versions`);
});

test("discarding the draft (D32)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  const product = await seedDiscardDraft(db, ctx, team);
  await shoot(page, "D32", `/it/app/products/${product.id}/editor?view=list`, async (p) => {
    await p.getByRole("button", { name: "Scarta la bozza" }).click();
    await p.getByRole("alertdialog").waitFor();
  });
});

test("the model as a map (D3)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  const product = await seedConfigurator(db, ctx, team);
  await shoot(page, "D3", `/it/app/products/${product.id}/editor`, async (p, variant) => {
    // The board has the central post's rule open.
    if (variant === "desktop")
      await p.locator("[data-slot=flow-node]").getByRole("button", { name: "Regola" }).first().click();
  });
});

test("eve beside the editor, a proposal waiting (F1)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  const product = await seedConfigurator(db, ctx, team);
  // The board's conversation in place of the agent's (boards/eve-stream.ts); the panel resumes it as it would a real one.
  await page.addInitScript(
    (key) => window.sessionStorage.setItem(key, "session_board_f1"),
    `eve-session:${ctx.organizationId}`,
  );
  const stream = boardConversation(product.id);
  await page.route("**/eve/v1/session/session_board_f1/stream**", (route) =>
    route.fulfill({
      status: 200,
      headers: {
        "content-type": "application/x-ndjson; charset=utf-8",
        "x-eve-session-id": "session_board_f1",
        "x-eve-stream-format": "ndjson",
        "x-eve-stream-tail-index": String(stream.tail),
        "x-eve-stream-version": "27",
      },
      body: stream.body,
    }),
  );
  await page.setViewportSize(sizes.desktop);
  await page.goto(`/it/app/products/${product.id}/editor`);
  await page.waitForLoadState("networkidle");
  await hydrated(page);
  await page.getByRole("button", { name: "Chiedi a eve" }).click();
  await page.getByTestId("eve-proposal").waitFor();
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  // Board F5: the waiting proposal opens over the page with its effect, as the engine works it out.
  const dialog = page.getByTestId("eve-proposal-dialog");
  await dialog.getByText("motore:", { exact: false }).waitFor();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/F5-desktop.png` });
  await pageFacts(page, `${out}/F5-desktop.page.json`);
  await dialog.getByRole("button", { name: "Chiudi" }).first().click();
  await dialog.waitFor({ state: "detached" });
  await page.mouse.move(0, 0);
  await page.screenshot({ path: `${out}/F1-desktop.png` });
  await pageFacts(page, `${out}/F1-desktop.page.json`);
});

test("dependencies and conflicts of a model (D38)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  const product = await seedDependencies(db, ctx, team);
  await shoot(page, "D38", `/it/app/products/${product.id}/dependencies`);
});

test("a Rule as a map of its conditions (D37)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  const product = await seedRuleBuilder(db, ctx, team);
  await shoot(page, "D37", `/it/app/products/${product.id}/rules/r_07`, async (p, variant) => {
    // The board has the first condition open.
    if (variant === "desktop")
      await p.locator('[data-slot=flow-node][data-finding="success"]').first().getByRole("button").click();
  });
});

test("the modules of a product and what ties them (D39)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  const product = await seedDependencies(db, ctx, team);
  await shoot(page, "D39", `/it/app/products/${product.id}/structure`, async (p, variant) => {
    // The board has what two modules share open.
    if (variant === "desktop") await p.locator("[data-slot=flow-pill]").first().getByRole("button").click();
  });
});

test("two versions of a product on the map (D40)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  const product = await seedCompareGraph(db, ctx, team);
  await shoot(
    page,
    "D40",
    `/it/app/products/${product.id}/versions/compare?view=graph&to=draft`,
    async (p, variant) => {
      // The board has the central post's rule open.
      if (variant === "desktop")
        await p.locator("[data-slot=flow-node]").getByRole("button", { name: /r 07/i }).click();
    },
  );
});

test("a configuration simulated on the map (D42)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  const product = await seedConfigurator(db, ctx, team);
  const chosen = encodeURIComponent(
    JSON.stringify({ larghezza: 4800, profondita: 3500, installazione: "autoportante", led: false }),
  );
  await shoot(page, "D42", `/it/app/products/${product.id}/simulate?view=graph&s=${chosen}`);
});

test("publishing a version (D27)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  const product = await seedPublishVersion(db, ctx, team);
  await shoot(page, "D27", `/it/app/products/${product.id}/versions?publish`, async (p) => {
    await expect(p.getByRole("button", { name: "Pubblica v5" })).toBeEnabled();
  });
});

test("simulating a configuration (E4)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  const product = await seedSimulate(db, ctx, team);
  // The board's combination: a recessed pergola too deep for the recess.
  const s = {
    larghezza: 5000,
    profondita: 3500,
    installazione: "incasso",
    lamelle: "orientabili",
    colore: "ral7016",
    led: true,
  };
  await shoot(page, "E4", `/it/app/products/${product.id}/simulate?s=${encodeURIComponent(JSON.stringify(s))}`);
});

test("deprecating a version (D28)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  const { product, version } = await seedDeprecateVersion(db, ctx, team);
  await shoot(page, "D28", `/it/app/products/${product.id}/versions?deprecate=${version}`);
});

test("two versions of a product side by side (D26)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  const { product, to } = await seedVersionCompare(db, ctx, team);
  await shoot(page, "D26", `/it/app/products/${product.id}/versions/compare?to=${to}`);
});

test("website requests with the boards' data (G8)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  await seedSiteRequests(db, ctx, team);
  await shoot(page, "G8", "/it/app/requests");
});

test("the webhooks with the boards' data (C6)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await seedTeam(db, ctx);
  await seedWebhooks(db, ctx);
  await shoot(page, "C6", "/it/app/settings/webhooks");
});

test("the API keys with the boards' data (C5)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  await seedApiKeys(db, await ownerContext(db, email));
  await shoot(page, "C5", "/it/app/settings/api-keys");
});

test("the connected agents with the boards' data (C40)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  await seedAgents(db, await ownerContext(db, email));
  await shoot(page, "C40", "/it/app/settings/agents");
});

test("the widget's settings with the boards' data (C8)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  await seedWidget(db, await ownerContext(db, email));
  await shoot(page, "C8", "/it/app/settings/widget");
});

test("the organization's functions with the boards' data (C4)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  // As the board: the SDK switched on by the platform, MCP left off.
  await db
    .insert(schema.organizationCapabilities)
    .values({ organizationId: ctx.organizationId, capability: "sdk", enabled: true, updatedBy: ctx.userId })
    .onConflictDoUpdate({
      target: [schema.organizationCapabilities.organizationId, schema.organizationCapabilities.capability],
      set: { enabled: true },
    });
  await shoot(page, "C4", "/it/app/settings/capabilities");
});

test("the organization's brand with the boards' data (C38)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  await brandService.update(db, await ownerContext(db, email), {
    primary: "#2f6b4f",
    accent: "#c98a2e",
    font: "geist",
    radius: 8,
    hidePlatformName: true,
  });
  // The boards name the platform «[Nome prodotto]» (its name is a setting, board P21).
  await db
    .insert(schema.platformSettings)
    .values({ section: "general", values: { productName: "[Nome prodotto]" } })
    .onConflictDoUpdate({
      target: schema.platformSettings.section,
      set: { values: { productName: "[Nome prodotto]" } },
    });
  // The board is 1400px tall on a computer: the whole form down to "Dove si usa".
  await shoot(page, "C38", "/it/app/settings/brand", async (p, variant) => {
    if (variant === "desktop") await p.setViewportSize({ width: 1440, height: 1400 });
  });
  await clearSettings(db, "general");
});

test("the organization's data (C9)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await seedTeam(db, ctx);
  await seedOrganizationData(db, ctx.organizationId);
  await shoot(page, "C9", "/it/app/settings");
});

test("a member's page and the transfer of ownership (C25, C27)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await seedMembers(db, ctx);
  const marco = await seedMember(db, ctx);
  await seedCatalog(db, ctx);
  await shoot(page, "C25", `/it/app/settings/members/${marco}`);
  await shoot(page, "C27", `/it/app/settings/members/${marco}`, async (p, variant) => {
    await p.getByRole("button", { name: variant === "phone" ? "Trasferisci" : "Trasferisci la proprietà" }).click();
    const dialog = p.getByRole("dialog");
    await dialog.getByLabel("Nuovo owner").selectOption({ label: "Giulia Neri · giulia@auroratende.it" });
    await dialog.getByLabel("Per confermare scrivi il nome").fill("Aurora Tende");
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await p.waitForTimeout(600);
  });
});

test("the person's profile (C10)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await seedTeam(db, ctx);
  await seedCatalog(db, ctx);
  await seedProfile(db, ctx);
  await page.addInitScript(() => localStorage.setItem("theme", "system"));
  await shoot(page, "C10", "/it/app/profile");
});

test("what the person is told, and where (C21, C22)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await seedTeam(db, ctx);
  await seedCatalog(db, ctx);
  await seedDataTables(db, ctx);
  await seedNotifications(db, ctx);
  await shoot(page, "C22", "/it/app/profile/notifications");
  // On a computer the bell opens the list over the home; on a phone the list is a page of its own.
  await shoot(page, "C21", "/it/app", async (p, variant) => {
    if (variant === "desktop") {
      await p.getByRole("button", { name: /^Notifiche/ }).click();
      await p.getByText("Webhook in errore").waitFor();
      // The board draws the list alone, over a home with nothing but its greeting.
      await p.addStyleTag({ content: "main main > :not(:first-child){visibility:hidden}" });
    } else {
      await p.goto("/it/app/notifications");
      await p.waitForLoadState("networkidle");
    }
    await p.waitForTimeout(500);
  });
});

test("search, the command palette and the keys (C23, C24, C31)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const team = await seedTeam(db, ctx);
  await seedCatalog(db, ctx);
  await seedDataTables(db, ctx);
  await seedQuotes(db, ctx, team, { gross: "1695153" });
  await seedSearch(db, ctx);
  // The boards draw them over a home with nothing but its greeting.
  const bare = "main main > *{visibility:hidden} main h1{visibility:visible}";
  // The phone's board finds less.
  await shoot(page, "C24", "/it/app/search?q=pergola", async (p, variant) => {
    if (variant === "phone") await p.goto("/it/app/search?q=pb");
    await p.waitForLoadState("networkidle");
  });
  await shoot(page, "C23", "/it/app", async (p, variant) => {
    await p.addStyleTag({ content: bare });
    await p.keyboard.press("Control+k");
    await p
      .getByRole("dialog")
      .getByRole(variant === "desktop" ? "combobox" : "searchbox")
      .fill("pb");
    await p.getByText("Prodotto", { exact: true }).first().waitFor();
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await p.waitForTimeout(700);
  });
  await shoot(page, "C31", "/it/app", async (p) => {
    await p.addStyleTag({ content: bare });
    await p.keyboard.press("?");
    await p.getByRole("dialog").waitFor();
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await p.waitForTimeout(700);
  });
});

test("one webhook delivery and its attempts (C28)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await seedTeam(db, ctx);
  await seedCatalog(db, ctx);
  await seedDataTables(db, ctx);
  await shoot(page, "C28", `/it/app/settings/webhooks/${await seedFailedDelivery(db, ctx)}`);
});

test("a page the role does not open (Z3)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await seedTeam(db, ctx);
  await seedCatalog(db, ctx);
  await seedDataTables(db, ctx);
  await db.update(schema.member).set({ role: "sales" }).where(eq(schema.member.userId, ctx.userId));
  await shoot(page, "Z3", "/it/app/settings/webhooks");
});

test("the industry packs, one with an update (C20, C30)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await seedTeam(db, ctx);
  await seedCatalog(db, ctx);
  const restore = await seedInstalledPack(db, ctx);
  try {
    await shoot(page, "C20", "/it/app/settings/packs");
    await shoot(page, "C30", "/it/app/settings/packs/board-tende");
  } finally {
    await restore();
  }
});

test("the first steps over the home (B13)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await db.update(schema.user).set({ name: "Luca D." }).where(eq(schema.user.id, ctx.userId));
  const line = await configuratorService.create(db, ctx, { name: "Pergole", sector: "tende-pergole" });
  await modelService.createProduct(db, ctx, { configuratorId: line.id, key: "pb_300", name: "Pergola PB-300" });
  await shoot(page, "B13", "/it/app", async (p, variant) => {
    if (variant === "phone") await p.getByRole("button", { name: /^Per iniziare/ }).click();
    // The board draws the list alone, over a home with nothing but its greeting.
    await p.addStyleTag({
      content:
        "main main > :not([data-size=guide],[data-slot^=drawer]):is(header,div,[data-slot=card]):not(:has(h1)),main main h1 ~ *,main main [data-slot=card]:not([data-size=guide]){visibility:hidden}",
    });
    await p.getByText("3 di 7 fatti").waitFor();
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await p.waitForTimeout(700);
  });
});

test("the runs of a product's tests (E6)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await db.update(schema.user).set({ name: "Luca D." }).where(eq(schema.user.id, ctx.userId));
  await seedTeam(db, ctx);
  await seedCatalog(db, ctx, { bulk: false });
  const product = (await modelService.listProducts(db, ctx)).find((p) => p.key === "pb_300");
  if (!product) throw new Error("PB-300 is not in the catalogue");
  await seedTestRuns(db, ctx, product.id);
  await shoot(page, "E6", `/it/app/products/${product.id}/tests/runs`);
});

test("importing a product's model from a file (D33)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await seedTeam(db, ctx);
  await seedCatalog(db, ctx, { bulk: false });
  const target = (await modelService.listProducts(db, ctx)).find((p) => p.key === "pb_300");
  if (!target) throw new Error("PB-300 is not in the catalogue");
  // An import never covers work in progress.
  await modelService.discardDraft(db, ctx, target.id);
  const { document: empty } = await modelService.getDraft(db, ctx, target.id);
  // The board's file: 26 rules in 5 modules.
  const file = {
    ...empty,
    model: {
      ...empty.model,
      modules: Array.from({ length: 5 }, (_, i) => ({ id: `modulo_${i}`, label: `Modulo ${i}` })),
      attributes: [{ id: "led", type: "boolean" }],
      rules: Array.from({ length: 26 }, (_, i) => ({
        id: `r_${i}`,
        when: { k: "ref", id: "led" },
        label: `R-${i}`,
        actions: [{ do: "setDefault", attr: "led", value: true }],
      })),
    },
  };
  await shoot(page, "D33", `/it/app/products/${target.id}?model=import`, async (p) => {
    await p.locator("input[type=file]").setInputFiles({
      name: "pb-300.model.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(file)),
    });
    await p.getByText("26 regole").waitFor();
    // The board draws the dialog over the product's title and tabs alone.
    await p.addStyleTag({
      content:
        "[role=tabpanel],[role=tabpanel] *,[data-slot=page-header-actions],[data-slot=page-header] [data-slot=badge],main main > span:has([data-slot=badge]){visibility:hidden} @media (width < 768px){main main [role=tablist]{visibility:hidden}}",
    });
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await p.waitForTimeout(700);
  });
});

test("the organization's AI settings, no key of its own yet (C14)", async ({ page }) => {
  await newOrganization(page, "Aurora Tende e Pergole");
  await shoot(page, "C14", "/it/app/settings/ai");
});

test("eve's activity: what it did and what waits for a decision (F9)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await seedCatalog(db, ctx, { bulk: false });
  const products = await modelService.listProducts(db, ctx);
  const id = (key: string) => products.find((p) => p.key === key)?.id;
  // The board's four pieces of work, at the times it writes (the clock is fixed at 20 December, 09:00).
  const at = (iso: string) => new Date(iso);
  const work = [
    ["tests", "pb_300", "da PB-300 v4", "done", { tests: 8 }, "2026-12-18T10:00:00Z", 0],
    ["conversation", "pb_300", "«togli RAL 9005»", "awaiting", { commands: 3 }, "2026-12-19T15:00:00Z", 0],
    ["interview", "pa_200", "con Marco Bianchi · 18 min", "paused", { answers: 6 }, "2026-12-19T17:00:00Z", 0],
    [
      "documents",
      "pa_200",
      "listino_2027.pdf, scheda_PA200.pdf",
      "done",
      { proposals: 12, questions: 2, documents: 138 },
      "2026-12-20T08:40:00Z",
      41_200_000,
    ],
  ] as const;
  for (const [kind, key, subject, status, result, when, cost] of work) {
    const run = await eveRunsService.start(db, ctx, { kind, productId: id(key), subject }, at(when));
    await eveRunsService.update(db, ctx, run.id, { status, result }, at(when));
    if (cost)
      await eveRunsService.addUsage(db, ctx, run.id, {
        model: "claude-sonnet-5-6",
        inputTokens: 1_200_000,
        outputTokens: 90_000,
        costMicros: cost,
        currency: "EUR",
      });
  }
  await shoot(page, "F9", "/it/app/eve");
});

test("an agent asks to use the MCP (B15)", async ({ page, request }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  // The board's person: an earlier run that took the address gives it back.
  const db = boardDb();
  const board = "luca@auroratende.it";
  await db
    .update(schema.user)
    .set({ email: `luca-${Date.now()}@example.test` })
    .where(eq(schema.user.email, board));
  await db.update(schema.user).set({ email: board }).where(eq(schema.user.email, email));
  const callback = "http://127.0.0.1:53682/callback";
  const client = (await (
    await request.post("/api/auth/oauth2/register", {
      data: {
        client_name: "Claude Code",
        redirect_uris: [callback],
        token_endpoint_auth_method: "none",
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        scope: "configure offline_access",
      },
    })
  ).json()) as { client_id: string };
  const url = new URL("/api/auth/oauth2/authorize", page.url());
  for (const [k, v] of Object.entries({
    response_type: "code",
    client_id: client.client_id,
    redirect_uri: callback,
    scope: "configure offline_access",
    state: "board",
    code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    code_challenge_method: "S256",
    resource: `${new URL(page.url()).origin}/api/mcp`,
  }))
    url.searchParams.set(k, v);
  // The boards name the platform «[Nome prodotto]» (its name is a setting, board P21).
  await db
    .insert(schema.platformSettings)
    .values({ section: "general", values: { productName: "[Nome prodotto]" } })
    .onConflictDoUpdate({
      target: schema.platformSettings.section,
      set: { values: { productName: "[Nome prodotto]" } },
    });
  await page.goto(url.toString());
  await page.waitForURL(/\/oauth\/consent/);
  await shoot(page, "B15", new URL(page.url()).pathname + new URL(page.url()).search);
  await clearSettings(db, "general");
});

test.describe("at twice the pixels, as the demo site's boards", () => {
  test.use({ deviceScaleFactor: 2 });

  test("the Valbrina demo site: home and the window page with the widget (V1, V2)", async ({ page }) => {
    execFileSync(
      process.execPath,
      [
        "--experimental-transform-types",
        fileURLToPath(new URL("../../../../packages/services/scripts/seed-valbrina.ts", import.meta.url)),
        "localhost",
      ],
      { env: process.env, stdio: "inherit" },
    );
    await shoot(page, "V1", "/demo/valbrina/index.html");
    // V2: two sashes, 1.200 × 1.400, PVC, on the material step as on the board.
    await shoot(page, "V2", "/demo/valbrina/finestra.html", async (p) => {
      const frame = await (await p.waitForSelector("iframe", { timeout: 60_000 })).contentFrame();
      if (!frame) throw new Error("no widget frame");
      await frame.waitForFunction(() => (window as unknown as { cpqAgent?: unknown }).cpqAgent, null, {
        timeout: 60_000,
      });
      await frame.evaluate(() =>
        (
          window as unknown as {
            cpqAgent: { act: (i: { steps: { ref: string; action: string; args?: unknown[] }[] }) => Promise<unknown> };
          }
        ).cpqAgent.act({
          steps: [
            { ref: "Tipologia", action: "setValue", args: ["Due ante"] },
            { ref: "Materiale", action: "setValue", args: ["PVC"] },
            { ref: "Larghezza", action: "setValue", args: [1200] },
            { ref: "Altezza", action: "setValue", args: [1400] },
          ],
        }),
      );
      // Back to the first step, whichever step the agent's last field left open, then on to the material.
      const back = frame.getByRole("button", { name: "Indietro" }).first();
      for (let i = 0; i < 6 && (await back.count()) > 0 && (await back.isEnabled()); i++) await back.click();
      await frame.getByRole("button", { name: "Avanti" }).filter({ visible: true }).first().click();
      await p.waitForLoadState("networkidle");
      await p.evaluate(() => window.scrollTo(0, 0));
      await frame.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    });
  });
});

/**
 * The page of Aurora's own site that holds the widget, as the H boards draw it: the customer's site, not this
 * app's, so the test serves it at the address named and the widget comes from this app through widget.js.
 */
async function auroraSite(page: Page, address: string, product: string) {
  const app = process.env.APP_URL ?? "http://localhost:3100";
  await page.route(address, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html lang="it"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Pergola bioclimatica · Aurora</title>
<style>
  body{margin:0;background:#faf7f2;font-family:Georgia,"Times New Roman",serif;color:#1f2a24}
  header{display:flex;align-items:center;height:72px;padding:0 64px;background:#fff;border-bottom:1px solid #e7e1d6}
  .brand{font-weight:700;font-size:20px;color:#2f6b4f}
  nav{margin-left:auto;display:flex;gap:28px;font-size:14px}
  main{padding:30px 64px}
  .crumb{font-size:13px;color:#6f6a60}
  h1{font-weight:400;font-size:30px;margin:14px 0 20px}
  .widget{background:#fff;border:1px solid #e7e1d6;border-radius:8px;overflow:hidden}
  .menu{display:none;margin-left:auto;font-size:22px}
  @media (max-width:640px){
    body{background:#fff}header{height:56px;padding:0 16px}.brand{font-weight:400;font-size:18px}nav{display:none}
    .menu{display:block}main{padding:0}.crumb,h1{display:none}.widget{border:0;border-radius:0}
    .widget iframe{min-height:calc(100dvh - 57px)!important}
  }
</style></head><body>
<header><span class="brand">Aurora · Tende e Pergole</span><nav><span>Pergole</span><span>Tende</span>
<span>Realizzazioni</span><span>Chi siamo</span><span>Contatti</span></nav><span class="menu">☰</span></header>
<main><div class="crumb">Pergole › Pergola bioclimatica</div><h1>Configura la tua pergola bioclimatica</h1>
<div class="widget"><script src="${app}/widget.js" data-org="aurora-tende" data-product="${product}" data-lang="it"
 data-min-height="680" async></script></div></main></body></html>`,
    }),
  );
}

test("the widget inside a site Aurora did not allow (H8)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await seedCatalog(db, ctx, { bulk: false });
  await seedWidget(db, ctx, { catalog: true });
  // Another address of this machine: a site that is not Aurora's allowed one, and that the browser lets reach the
  // app (a public site may not call a local one).
  const address = "http://127.0.0.1:3100/aurora/pergole/bioclimatica";
  // The site and the app are both on this machine: the browser asks the person before a page reaches another
  // local address (Local Network Access). On the Internet the customer's site and the app are both public.
  await page.context().grantPermissions(["local-network-access"]);
  await auroraSite(page, address, "pb_300");
  // The phone's board: on Aurora's own site, a product Aurora took out of the widget (TC-80 is not among its two).
  const own = "https://auroratende.it/tende/caduta";
  await auroraSite(page, own, "tc_80");
  await shoot(page, "H8", address, async (p, variant) => {
    if (variant === "phone") await p.goto(own);
    const frame = await (await p.waitForSelector("iframe", { timeout: 60_000 })).contentFrame();
    if (!frame) throw new Error("no widget frame");
    await frame
      .getByText(variant === "phone" ? "Prodotto non disponibile" : "Configuratore non disponibile su questo sito")
      .waitFor({ timeout: 60_000 });
    await frame.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  });
});

test("the quote request from Aurora's site and its confirmation (H2, H3)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  // The configurator boards' pergola (seedConfigurator), published, on the widget.
  await seedConfigurator(db, ctx, await seedTeam(db, ctx));
  await seedWidget(db, ctx, { catalog: true });
  const own = "https://auroratende.it/pergole/bioclimatica";
  await page.context().grantPermissions(["local-network-access"]);
  await auroraSite(page, own, "pb_300");
  // The board's request: Luca Marini's details, the box ticked, the focus off the fields.
  const request = async (p: Page) => {
    const frame = await (await p.waitForSelector("iframe", { timeout: 60_000 })).contentFrame();
    if (!frame) throw new Error("no widget frame");
    await frame.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    // The board's pergola, set through the widget's bridge for agents: 4.000 × 3.500, free-standing, RAL 7016, LEDs.
    await frame.waitForFunction(() => (window as unknown as { cpqAgent?: unknown }).cpqAgent, null, {
      timeout: 60_000,
    });
    await frame.evaluate(() =>
      (
        window as unknown as {
          cpqAgent: { act: (i: { steps: { ref: string; action: string; args?: unknown[] }[] }) => Promise<unknown> };
        }
      ).cpqAgent.act({
        steps: [
          { ref: "Larghezza", action: "setValue", args: [4000] },
          { ref: "Profondità", action: "setValue", args: [3500] },
          { ref: "Tipo di installazione", action: "setValue", args: ["Autoportante"] },
          { ref: "Colore", action: "setValue", args: ["RAL 7016"] },
          { ref: "Illuminazione LED", action: "setValue", args: [true] },
          { ref: "Montaggio", action: "setValue", args: ["Montaggio incluso"] },
        ],
      }),
    );
    // On a phone the request comes after the last step.
    const ask = frame.getByRole("button", { name: "Richiedi il preventivo" }).filter({ visible: true }).first();
    const next = frame.getByRole("button", { name: "Avanti" }).filter({ visible: true }).first();
    for (let i = 0; i < 8 && !(await ask.count()); i++) {
      // The step shows the installation again: the board's choice, if the bridge's has not reached it.
      if (!(await next.isEnabled())) await frame.getByText("Autoportante", { exact: true }).click();
      await next.click();
    }
    await ask.click();
    await frame.locator("#w-name").fill("Luca Marini");
    await frame.locator("#w-email").fill("l.marini@esempio.it");
    await frame.locator("#w-phone").fill("333 000 1122");
    await frame.locator("#w-postcode").fill("24121");
    await frame.locator("#w-message").fill("Per il dehors del bar, vorrei montaggio a marzo.");
    await frame.locator("#w-consent").click();
    await frame.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    return frame;
  };
  await shoot(page, "H2", own, async (p) => {
    await request(p);
  });
  await shoot(page, "H3", own, async (p) => {
    const frame = await request(p);
    await frame.getByRole("button", { name: "Invia la richiesta" }).click();
    await frame.getByText("Richiesta inviata").waitFor({ timeout: 60_000 });
  });
});

test("why the widget keeps an option out of reach, and a code picked up again (H6, H7)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  await seedConfigurator(db, ctx, await seedTeam(db, ctx));
  await seedWidget(db, ctx, { catalog: true });
  const code = await widgetBoardPergola(db, ctx);
  const own = "https://auroratende.it/pergole/bioclimatica";
  await page.context().grantPermissions(["local-network-access"]);
  await auroraSite(page, own, "pb_300");
  const widget = async (p: Page) => {
    const frame = await (await p.waitForSelector("iframe", { timeout: 60_000 })).contentFrame();
    if (!frame) throw new Error("no widget frame");
    await frame.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    return frame;
  };
  /** The board's pergola, through the widget's bridge for agents, up to its second step. */
  const pergola = async (p: Page) => {
    const frame = await widget(p);
    await frame.waitForFunction(() => (window as unknown as { cpqAgent?: unknown }).cpqAgent, null, {
      timeout: 60_000,
    });
    await frame.evaluate(() =>
      (
        window as unknown as {
          cpqAgent: { act: (i: { steps: { ref: string; action: string; args?: unknown[] }[] }) => Promise<unknown> };
        }
      ).cpqAgent.act({
        steps: [
          { ref: "Larghezza", action: "setValue", args: [4000] },
          { ref: "Profondità", action: "setValue", args: [3500] },
        ],
      }),
    );
    await frame.getByRole("button", { name: "Avanti" }).filter({ visible: true }).first().click();
    await frame.getByText("Autoportante", { exact: true }).click();
    return frame;
  };
  await shoot(page, "H7", own, async (p) => {
    const frame = await widget(p);
    await frame.getByRole("button", { name: "Hai già un codice? Riprendi" }).filter({ visible: true }).click();
    await frame.locator("#w-code").fill(code);
    await frame.getByRole("dialog").getByRole("button", { name: "Riprendi" }).and(frame.locator(":enabled")).waitFor();
    await frame.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await p.waitForTimeout(700);
  });
  await shoot(page, "H6", own, async (p) => {
    const frame = await pergola(p);
    await frame.getByRole("button", { name: "Perché non è disponibile?" }).first().click();
    await frame.getByRole("button", { name: "Applica" }).waitFor();
    await frame.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await p.waitForTimeout(700);
  });
});
