import { schema } from "@cpq-platform/db";
import { expect, test } from "@playwright/test";
import { boardDb, ownerContext } from "./boards/fixture";
import { newOrganization } from "./helpers";

/** F6.3.6: an agent the owner authorized on /oauth/consent shows in «Agenti collegati», and «Revoca» takes it out. */
test("an authorized agent is listed and revoked (F6.3.6)", async ({ page }) => {
  const email = await newOrganization(page, "Aurora Tende e Pergole");
  const db = boardDb();
  const ctx = await ownerContext(db, email);
  const now = new Date();
  const clientId = `claude-code-${ctx.organizationId}`;
  await db
    .insert(schema.oauthClient)
    .values({ id: clientId, clientId, name: "Claude Code", redirectUris: ["http://localhost/cb"] });
  await db.insert(schema.oauthConsent).values({
    id: `consent-${ctx.organizationId}`,
    clientId,
    userId: ctx.userId,
    referenceId: ctx.organizationId,
    scopes: ["configure"],
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.oauthAccessToken).values({
    id: `t-${ctx.organizationId}`,
    token: `access-${ctx.organizationId}`,
    clientId,
    userId: ctx.userId,
    referenceId: ctx.organizationId,
    scopes: ["configure"],
    expiresAt: new Date(now.getTime() + 3_600_000),
    createdAt: now,
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/it/app/settings/agents");
  const row = page.getByRole("row").filter({ hasText: "Claude Code" });
  await expect(row).toContainText("configure");
  await page.screenshot({ path: test.info().outputPath("agents-desktop.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: test.info().outputPath("agents-phone.png") });
  await page.setViewportSize({ width: 1440, height: 900 });

  await row.getByRole("button", { name: "Revoca Claude Code" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Revoca" }).click();
  await expect(page.getByText("Nessun agente collegato")).toBeVisible();
  const [token] = await db
    .select()
    .from(schema.oauthAccessToken)
    .where((await import("drizzle-orm")).eq(schema.oauthAccessToken.clientId, clientId));
  expect(token?.revoked).toBeInstanceOf(Date);
});
