import { expect, test } from "@playwright/test";
import { emailedCode, newOrganization, uniqueEmail } from "./helpers";

// Board C10: the name is saved on leaving its field, a passkey added here is listed, the other sessions close.
test("a person changes their name, adds a passkey and leaves the other sessions", async ({ page }) => {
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
  await newOrganization(page, "Ferri Serramenti");
  await page.getByRole("button", { name: "Il tuo account" }).click();
  await page.getByRole("menuitem", { name: "Profilo" }).click();
  await expect(page.getByRole("heading", { name: "Profilo" })).toBeVisible();

  const name = page.getByRole("textbox", { name: "Nome e cognome" });
  await name.fill("Giulia Ferri");
  await name.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Nome salvato." })).toBeVisible();
  await page.reload();
  await expect(name).toHaveValue("Giulia Ferri");

  await expect(page.getByText("nessuna", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Aggiungi una passkey" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Passkey aggiunta." })).toBeVisible();
  await expect(page.getByText("nessuna", { exact: true }).filter({ visible: true })).toHaveCount(0);

  await page.getByRole("button", { name: "Esci dalle altre sessioni" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Le altre sessioni sono chiuse." })).toBeVisible();

  // The email is how they sign in: a code from the present address, then one from the new.
  const address = uniqueEmail("giulia");
  await page.getByRole("textbox", { name: "Email" }).fill(address);
  const dialog = page.getByRole("dialog");
  const first = await emailedCode(() => page.getByRole("button", { name: "Cambia email" }).click());
  await dialog.getByRole("textbox").first().fill(first);
  const second = await emailedCode(() => dialog.getByRole("button", { name: "Continua" }).click());
  await expect(dialog.getByText(address)).toBeVisible();
  await dialog.getByRole("textbox").first().fill(second);
  await dialog.getByRole("button", { name: "Cambia email" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Email cambiata." })).toBeVisible();
  await expect(page.getByText(`${address} · Owner`)).toBeVisible();

  await page.getByRole("combobox", { name: "Lingua" }).selectOption("en");
  await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible();
});
