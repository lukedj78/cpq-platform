import { createDb, schema } from "@cpq-platform/db";
import { expect, type Page, test } from "@playwright/test";
import { and, eq } from "drizzle-orm";
import { newOrganization, signIn, uniqueEmail } from "./helpers";

async function operator(page: Page) {
  const email = uniqueEmail("operator");
  await signIn(page, email);
  await page.waitForURL(/onboarding/);
  await createDb(process.env.DATABASE_URL)
    .update(schema.user)
    .set({ role: "platform-owner" })
    .where(eq(schema.user.email, email));
}

test("an operator creates a tenant on trial and invites its owner, then switches a function off (P1, P2, P3)", async ({
  page,
}) => {
  await operator(page);
  await page.goto("/it/platform");
  await expect(page).toHaveURL(/\/it\/platform\/tenants$/);
  await page.getByRole("link", { name: "Nuovo tenant" }).first().click();

  const slug = `serramenti-${Date.now()}`;
  const owner = uniqueEmail("owner");
  await page.getByLabel("Nome dell’azienda").fill("Serramenti Ferri S.r.l.");
  await page.getByLabel("Indirizzo").fill(slug);
  await page.getByLabel("Email dell’owner").fill(owner);
  await page.getByRole("button", { name: "Crea e invita l’owner" }).click();

  await expect(page.getByRole("heading", { name: "Serramenti Ferri S.r.l.", level: 1 })).toBeVisible();
  await expect(page.getByText(/prova · 30 gg/).first()).toBeVisible();
  const db = createDb(process.env.DATABASE_URL);
  const [org] = await db.select().from(schema.organization).where(eq(schema.organization.slug, slug));
  const [invited] = await db
    .select()
    .from(schema.invitation)
    .where(and(eq(schema.invitation.organizationId, org?.id ?? ""), eq(schema.invitation.email, owner)));
  expect(invited).toMatchObject({ role: "owner", status: "pending" });

  // The same address again is refused.
  await page.goto("/it/platform/tenants/new");
  await page.getByLabel("Nome dell’azienda").fill("Altro");
  await page.getByLabel("Indirizzo").fill(slug);
  await page.getByLabel("Email dell’owner").fill(owner);
  await page.getByRole("button", { name: "Crea e invita l’owner" }).click();
  // The field's own error: the screen-reader announcer can hold the same words for a moment.
  await expect(page.locator('[data-slot="field-error"]', { hasText: "Questo indirizzo è già usato." })).toBeVisible();

  // P2: the widget off for this tenant.
  await page.goto(`/it/platform/tenants/${org?.id}`);
  await page.getByRole("switch", { name: "Widget" }).first().click();
  await expect
    .poll(async () => {
      const [row] = await db
        .select()
        .from(schema.organizationCapabilities)
        .where(eq(schema.organizationCapabilities.organizationId, org?.id ?? ""));
      return row ? [row.capability, row.enabled] : null;
    })
    .toEqual(["widget", false]);
});

test("a suspended organization's people see why instead of the app, until it is reactivated (Z10)", async ({
  page,
  browser,
}) => {
  const name = `Aurora ${Date.now()}`;
  await newOrganization(page, name);
  const db = createDb(process.env.DATABASE_URL);
  const [org] = await db.select().from(schema.organization).where(eq(schema.organization.name, name));
  const id = org?.id ?? "";
  expect(id).not.toBe("");

  const ops = await browser.newPage();
  await operator(ops);
  await ops.goto(`/it/platform/tenants/${id}`);
  await ops.getByRole("button", { name: "Sospendi" }).first().click();
  await ops.getByLabel("Motivo").fill("Contratto scaduto");
  await ops.getByRole("alertdialog").getByRole("button", { name: "Sospendi" }).click();
  await expect(ops.getByText("Motivo: Contratto scaduto")).toBeVisible();

  await page.goto("/it/app");
  await expect(page.getByText(/è sospesa/)).toBeVisible();

  await ops.getByRole("button", { name: "Riattiva" }).first().click();
  await expect(ops.getByText("Motivo: Contratto scaduto")).toBeHidden();
  await page.goto("/it/app");
  await expect(page.getByText(/è sospesa/)).toBeHidden();
});
