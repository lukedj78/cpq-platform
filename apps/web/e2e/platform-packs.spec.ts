import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createDb, schema } from "@cpq-platform/db";
import { expect, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { strToU8, zipSync } from "fflate";
import { signIn, uniqueEmail } from "./helpers";

const PERGOLA = fileURLToPath(new URL("../../../packages/engine/sectors/json/tende-pergole", import.meta.url));

/** The repository's pergola pack under another id, zipped in a folder as an operator would. */
function pergolaZip(id: string, mutate?: (files: Record<string, string>) => void): Buffer {
  const files: Record<string, string> = {};
  for (const name of readdirSync(PERGOLA)) files[name] = readFileSync(join(PERGOLA, name), "utf8");
  files["pack.json"] = JSON.stringify({ ...JSON.parse(files["pack.json"] as string), id, name: `Pergole ${id}` });
  mutate?.(files);
  const folder = Object.fromEntries(Object.entries(files).map(([n, text]) => [n, strToU8(text)]));
  return Buffer.from(zipSync({ [id]: folder }));
}

test("an operator uploads an industry pack and reads its report (P6, P27, P28)", async ({ page }) => {
  const email = uniqueEmail("operator");
  await signIn(page, email);
  await page.waitForURL(/onboarding/);
  await createDb(process.env.DATABASE_URL)
    .update(schema.user)
    .set({ role: "platform-owner" })
    .where(eq(schema.user.email, email));
  await page.goto("/it/platform/packs");
  await expect(page.getByRole("heading", { name: "Pacchetti di settore" })).toBeVisible();

  const id = `pergole-${Date.now()}`;
  const upload = async (buffer: Buffer, name: string) => {
    await page.getByRole("button", { name: "Carica pacchetto" }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Carica un pacchetto di settore")).toBeVisible();
    await page.locator("input[type=file]").first().setInputFiles({ name, mimeType: "application/zip", buffer });
    return dialog;
  };

  // Not a pack: refused before anything reaches the server.
  let dialog = await upload(Buffer.from(zipSync({ "readme.json": strToU8("{}") })), "nope.zip");
  await expect(dialog.getByText("Il file non è un pacchetto")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Carica e controlla" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Annulla" }).click();

  // A sound pack: checked by the engine, stored as a draft, listed.
  dialog = await upload(pergolaZip(id), `${id}.zip`);
  await expect(dialog.getByLabel("Pacchetto", { exact: true })).toHaveValue(id);
  await dialog.getByRole("button", { name: "Carica e controlla" }).click();
  // The operator lands on the version's report (P28).
  await page.waitForURL(new RegExp(`/platform/packs/${id}/versions/1$`), { timeout: 120_000 });
  await expect(page.getByText(`Nessun errore: Pergole ${id} v1 si può pubblicare`)).toBeVisible();
  await expect(page.getByText("22 su 22")).toBeVisible();
  await page.goto("/it/platform/packs");
  const row = page.getByRole("row").filter({ hasText: id });
  await expect(row.getByText("superata")).toBeVisible();
  await expect(row.getByText("bozza")).toBeVisible();

  // A broken one lands too, with its errors, so the operator sees what to fix.
  const broken = `${id}-rotto`;
  dialog = await upload(
    pergolaZip(broken, (f) => {
      f["tenda_pergola.prices.json"] = "{ not json";
    }),
    `${broken}.zip`,
  );
  await dialog.getByRole("button", { name: "Carica e controlla" }).click();
  await page.waitForURL(new RegExp(`/platform/packs/${broken}/versions/1$`), { timeout: 120_000 });
  await expect(page.getByText(/errore?i?: questa versione non si può pubblicare/)).toBeVisible();
  await expect(page.getByText("tenda_pergola.prices.json non è JSON valido.")).toBeVisible();
});
