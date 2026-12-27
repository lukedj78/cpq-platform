import { readFileSync } from "node:fs";
import { type Browser, expect, type Page, type TestInfo } from "@playwright/test";

const LOG = process.env.E2E_SERVER_LOG ?? "/tmp/dev.log";
export const serverLog = () => readFileSync(LOG, "utf8");

/** Waits for the next line matching `re` that the server prints after `from` (a log offset). */
async function fromLog(from: number, re: RegExp): Promise<string> {
  for (let i = 0; i < 120; i++) {
    const m = [...serverLog().slice(from).matchAll(re)].at(-1);
    if (m?.[1]) return m[1];
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`nothing matching ${re} in the server log`);
}

export const uniqueEmail = (who: string) => `${who}${Date.now()}${Math.floor(Math.random() * 1e4)}@example.test`;

/** The code of an email the server would have sent, asked for by `ask`. */
export async function emailedCode(ask: () => Promise<unknown>) {
  const from = serverLog().length;
  await ask();
  return fromLog(from, /sign-in code \(email not sent: .*?\): (\d{6})/g);
}

/** The recovery link the server sends for what `ask` does (board B9). */
export async function emailedLink(ask: () => Promise<unknown>) {
  const from = serverLog().length;
  await ask();
  return fromLog(from, /recovery link \(email not sent: .*?\): (\S+)/g);
}

/** Run in the browser: the sign-in page then breaks while it is drawn (board Z2). */
export const breakPasskeys = () => {
  Object.defineProperty(window, "PublicKeyCredential", {
    get() {
      throw new Error("broken on purpose");
    },
  });
};

/** Signs in with an email code; `next` is the page to land on (same site). */
export async function signIn(page: Page, email: string, next?: string) {
  await page.goto(next ? `/it/sign-in?next=${encodeURIComponent(next)}` : "/it/sign-in");
  const from = serverLog().length;
  await page.getByLabel("Email di lavoro").fill(email);
  await page.getByRole("button", { name: "Inviami il codice" }).click();
  await page.locator("#otp").fill(await fromLog(from, /sign-in code \(email not sent: .*?\): (\d{6})/g));
  await page.getByRole("button", { name: "Verifica", exact: true }).click();
}

/** Board B8: a passkey is offered after the first steps; the tests go on without one. */
export async function skipPasskey(page: Page) {
  await page.waitForURL(/onboarding\/passkey/);
  await page.getByRole("link", { name: "Più tardi" }).click();
}

/** A new owner with a new organization, on /it/app. Returns the owner's email. */
export async function newOrganization(page: Page, name: string) {
  const email = uniqueEmail("owner");
  await signIn(page, email);
  await page.waitForURL(/onboarding/);
  await page.getByLabel("Nome dell'azienda").fill(name);
  // The address must be unique across runs on the same database.
  await page.getByLabel("Indirizzo").fill(`e2e-${Date.now()}`);
  await page.getByRole("button", { name: "Continua" }).click();
  // Board B11: no Industry Pack, so the organization starts empty.
  await page.waitForURL(/onboarding\/pack/);
  await page.getByText("Nessun pacchetto").click();
  await page.getByRole("button", { name: "Continua" }).click();
  await skipPasskey(page);
  await page.waitForURL(/\/it\/app$/);
  return email;
}

/** Invites a second person as admin and returns their signed-in page (four-eyes approval). */
export async function inviteAdmin(browser: Browser, owner: Page): Promise<Page> {
  const email = uniqueEmail("admin");
  await owner.goto("/it/app/settings/members");
  await owner.getByRole("button", { name: "Invita" }).click();
  const dialog = owner.getByRole("dialog");
  await dialog.getByLabel("Email").fill(email);
  await dialog.getByLabel("Ruolo").click();
  await owner.getByRole("option", { name: "Amministratore" }).click();
  const from = serverLog().length;
  await owner.getByRole("button", { name: "Manda l'invito" }).click();
  const link = await fromLog(from, /invitation link \(email not sent: [^)]*\): (\S+)/g);
  const admin = await (await browser.newContext()).newPage();
  // Board B4: the link alone, the name, then the code sent to the invited address.
  await admin.goto(link);
  await admin.getByLabel("Nome e cognome").fill("Anna Verdi");
  const code = await emailedCode(() => admin.getByRole("button", { name: "Accetta e ricevi il codice" }).click());
  await admin.locator("#otp").fill(code);
  await admin.getByRole("button", { name: "Verifica", exact: true }).click();
  await skipPasskey(admin);
  await admin.waitForURL(/\/it\/app$/);
  return admin;
}

/** The model as lists, in the editor: there it is changed, reviewed and published. */
export async function openEditor(page: Page, productUrl: string) {
  await page.goto(`${productUrl}/editor?view=list`);
}

/** Review by the modeler, approval by someone else, publication by the modeler. */
export async function reviewApprovePublish(owner: Page, admin: Page, productUrl: string) {
  await openEditor(owner, productUrl);
  await owner.getByRole("button", { name: "Invia in revisione" }).click();
  await expect(owner.getByText("Aspetta il sì di un’altra persona")).toBeVisible();
  await expect(owner.getByRole("button", { name: "Approva" })).toHaveCount(0);
  await openEditor(admin, productUrl);
  await admin.getByRole("button", { name: "Approva" }).click();
  await expect(admin.getByRole("button", { name: "Approva" })).toHaveCount(0);
  await owner.reload();
  await owner.getByRole("button", { name: "Pubblica" }).click();
  await owner.getByRole("alertdialog").getByRole("button", { name: "Pubblica" }).click();
  // Published, and nothing changed since: the editor names the version, not a new draft.
  await expect(owner.getByText("v1 pubblicata", { exact: true }).first()).toBeVisible();
  await owner.goto(productUrl);
  await expect(owner.getByText("v1 pubblicata").first()).toBeVisible();
}

/** Saves the open configuration, makes the quote, checks the preview and the PDF. */
export async function saveAndQuote(page: Page, name: string, gross: RegExp) {
  await page.getByRole("button", { name: "Salva configurazione" }).click();
  await page.getByRole("dialog").getByLabel("Nome").fill(name);
  await page.getByRole("dialog").getByRole("button", { name: "Salva" }).click();
  await page.waitForURL(/configurations\/.+/);
  await expect(page.getByRole("complementary").getByText(/CFG-\d{4}-[0-9A-Z]{3}/)).toBeVisible();
  await page.getByRole("button", { name: "Aggiungi al preventivo" }).click();
  await page.waitForURL(/quotes\/.+/);
  await expect(page.getByRole("heading", { name: /PR-\d{4}-0001/ })).toBeVisible();
  await expect(page.getByText("Riproducibile", { exact: true })).toBeVisible();
  await expect(page.locator("main").getByText(gross).first()).toBeVisible();
  const pdfUrl = `${page.url()}/pdf`;
  const [a, b] = [await page.request.get(pdfUrl), await page.request.get(pdfUrl)];
  expect(a.headers()["content-type"]).toBe("application/pdf");
  const [bytesA, bytesB] = [await a.body(), await b.body()];
  expect(bytesA.subarray(0, 5).toString()).toBe("%PDF-");
  expect(bytesA.equals(bytesB)).toBe(true);
}

/** Wireframe D44: a product line to put products in, from an Industry Pack sector or from none (""). */
export async function newConfigurator(page: Page, name: string, sector: string) {
  await page.goto("/it/app/configurators");
  await page.getByRole("button", { name: "Nuovo configuratore" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nome").fill(name);
  await dialog.getByLabel("Pacchetto di settore").selectOption(sector);
  await dialog.getByRole("button", { name: "Crea il configuratore" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("main").getByText(name, { exact: true }).locator("visible=true")).toBeVisible();
}

type AgentStep = { ref: string; action: string; args?: unknown[] };
type AgentSeen = { ref: string; component: string; label?: string; value?: unknown }[];
/** The page's agent bridge (ADR 0019), as the tests use it. */
export type AgentBridge = {
  act: (input: { steps: AgentStep[] }) => Promise<{
    ok: boolean;
    error?: { step: number; message: string };
    facts: Record<string, { value: unknown }>;
  }>;
  snapshot: () => AgentSeen;
  query: (input: { text?: string; closed?: boolean }) => Promise<AgentSeen | { error: string }>;
};

/** Chooses through the page's bridge, across the steps: for tests that need a configuration, not the clicks to it. */
export async function act(page: Page, ...steps: AgentStep[]) {
  await page.waitForFunction(() => "cpqAgent" in window);
  return page.evaluate((s) => (window as unknown as { cpqAgent: AgentBridge }).cpqAgent.act({ steps: s }), steps);
}

/**
 * What a page did, printed in the CI log only if its test fails: pages opened, requests sent, refused or failed, what
 * the console said. For a test that fails on CI alone, where the log is all there is to read (2026-12-27). Call the
 * answer in `afterEach`.
 */
export function trail(page: Page) {
  const start = Date.now();
  const seen: string[] = [];
  const say = (what: string, url = "") =>
    seen.push(`${Date.now() - start}ms ${what} ${url.replace(/^https?:\/\/[^/]+/, "").slice(0, 160)}`);
  page.on("framenavigated", (f) => {
    if (f === page.mainFrame()) say("opened", f.url());
  });
  page.on("request", (r) => {
    if (r.method() === "POST" || r.isNavigationRequest() || r.url().includes("/eve/")) say(r.method(), r.url());
  });
  page.on("response", (r) => {
    if (r.status() >= 400) say(`answered ${r.status()}`, r.url());
  });
  page.on("requestfailed", (r) => say(`failed ${r.failure()?.errorText ?? ""}`, r.url()));
  page.on("pageerror", (e) => say(`page error: ${e.message.slice(0, 300)}`));
  page.on("console", (m) => {
    if (m.type() === "error" || /reload|refresh|hmr/i.test(m.text())) say(`console: ${m.text().slice(0, 300)}`);
  });
  return (info: TestInfo) => {
    if (info.status !== info.expectedStatus) console.log(`what the page did in «${info.title}»:\n${seen.join("\n")}`);
  };
}
