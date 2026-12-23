import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

// F2.8.1: an error in the browser reaches the server's log, masked, with the page as a pattern.
test("an error in the browser is written in the server's log without personal data", async ({ page }) => {
  await page.goto("/it/sign-in");
  await expect(page.getByLabel("Email di lavoro")).toBeVisible();
  const reported = page.waitForResponse((r) => r.url().endsWith("/api/client-errors"));
  // Thrown until the page, once hydrated, is listening.
  await expect(async () => {
    const sent = page.waitForRequest((r) => r.url().endsWith("/api/client-errors"), { timeout: 2_000 });
    await page.evaluate(() => setTimeout(() => Promise.reject(new Error("boom for sara@example.test")), 0));
    await sent;
  }).toPass({ timeout: 30_000 });
  expect((await reported).status()).toBe(204);
  const log = process.env.E2E_SERVER_LOG ?? "/tmp/dev.log";
  await expect
    .poll(
      () =>
        readFileSync(log, "utf8")
          .split("\n")
          .filter((l) => l.includes('"browser error"'))
          .at(-1) ?? "",
    )
    .toContain('"message":"boom for [email]"');
  const line =
    readFileSync(log, "utf8")
      .split("\n")
      .filter((l) => l.includes('"browser error"'))
      .at(-1) ?? "";
  expect(line).toContain('"page":"/it/sign-in"');
  expect(line).not.toContain("sara@");
});
