import { createDb, schema } from "@cpq-platform/db";
import { expect, type Page, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { breakPasskeys, emailedLink, newOrganization, serverLog, uniqueEmail } from "./helpers";

/** A device that has passkeys and approves every request. */
async function passkeyDevice(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
}

test("a lost passkey: a link by email, used once, then a new passkey (B9, B8, Z7)", async ({ page, browser }) => {
  const email = await newOrganization(page, "Recupero S.r.l.");

  const other = await browser.newPage();
  await passkeyDevice(other);
  await other.goto("/it/sign-in/recover");
  await other.getByLabel("Email di lavoro").fill(email);
  const link = await emailedLink(async () => {
    await other.getByRole("button", { name: "Inviami il link" }).click();
    await expect(other.getByRole("heading", { name: "Controlla la tua email" })).toBeVisible();
  });
  await other.goto(link);
  await other.getByRole("button", { name: "Rientra" }).click();
  await other.waitForURL(/onboarding\/passkey/);
  await other.getByRole("button", { name: "Crea la passkey" }).click();
  await other.waitForURL(/\/it\/app$/);

  // The new passkey signs in, and who has one is not asked again.
  await other.goto("/it/onboarding/passkey");
  await other.waitForURL(/\/it\/app$/);
  await other.context().clearCookies();
  await other.goto("/it/sign-in");
  await other.getByRole("button", { name: "Accedi con passkey" }).click();
  await other.waitForURL(/\/it\/app$/);

  // The link worked once.
  await other.goto("/it/sign-in/recover");
  await other.goto(link);
  await other.getByRole("button", { name: "Rientra" }).click();
  await expect(other.getByRole("heading", { name: "Questo link è scaduto" })).toBeVisible();
  await other.close();
});

test("asking for a link does not say who has an account (B9)", async ({ page }) => {
  const from = serverLog().length;
  await page.goto("/it/sign-in/recover");
  await page.getByLabel("Email di lavoro").fill(uniqueEmail("nobody"));
  await page.getByRole("button", { name: "Inviami il link" }).click();
  await expect(page.getByRole("heading", { name: "Controlla la tua email" })).toBeVisible();
  expect(serverLog().slice(from)).not.toContain("recovery link");
});

test("too many requests lead to the page that says how long to wait (Z8)", async ({ page }) => {
  await page.route("**/api/auth/email-otp/send-verification-otp", (route) =>
    route.fulfill({ status: 429, json: { message: "Too many requests" } }),
  );
  await page.goto("/it/sign-in");
  await page.getByLabel("Email di lavoro").fill(uniqueEmail("fast"));
  await page.getByRole("button", { name: "Inviami il codice" }).click();
  await expect(page.getByRole("heading", { name: "Rallenta un attimo" })).toBeVisible();
  await expect(page.getByText("Riprova tra 60 secondi")).toBeVisible();
});

test("a session that ends keeps the page and what was typed in it (Z9)", async ({ page }) => {
  const email = await newOrganization(page, "Sessione S.r.l.");
  await page.goto("/it/app/profile");
  const typed = page.getByRole("textbox", { name: "Email" });
  await typed.fill("non.salvata@example.test");
  const db = createDb(process.env.DATABASE_URL);
  const [person] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.email, email));
  await db.delete(schema.session).where(eq(schema.session.userId, person?.id ?? ""));

  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("La sessione è scaduta")).toBeVisible();
  const from = serverLog().length;
  await dialog.getByRole("button", { name: "Ricevi un codice via email" }).click();
  await expect(dialog.locator("#session-code")).toBeVisible();
  await expect.poll(() => /sign-in code .*: (\d{6})/.exec(serverLog().slice(from))?.[1]).toBeTruthy();
  await dialog.locator("#session-code").fill(/sign-in code .*: (\d{6})/.exec(serverLog().slice(from))?.[1] ?? "");
  await dialog.getByRole("button", { name: "Verifica" }).click();
  await expect(dialog).toBeHidden();
  await expect(typed).toHaveValue("non.salvata@example.test");
  await page.reload();
  await expect(page).toHaveURL(/\/it\/app\/profile$/);
});

test("the way in from sign-in when this device has no passkey (B9)", async ({ page }) => {
  await page.route("**/api/auth/passkey/generate-authenticate-options*", (route) =>
    route.fulfill({ status: 400, json: { message: "no" } }),
  );
  await page.goto("/it/sign-in");
  await page.getByRole("button", { name: "Accedi con passkey" }).click();
  await page.getByRole("link", { name: "recupera l’accesso" }).click();
  await expect(page.getByRole("heading", { name: "Recupera l’accesso" })).toBeVisible();
});

test("a page that breaks says so and sends the error to the log (Z2)", async ({ page }) => {
  await page.addInitScript(breakPasskeys);
  const reported = page.waitForRequest("**/api/client-errors");
  await page.goto("/it/sign-in");
  await expect(page.getByRole("heading", { name: "Qualcosa si è rotto da parte nostra" })).toBeVisible();
  await reported;
});
