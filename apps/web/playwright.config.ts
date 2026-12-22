import { defineConfig } from "@playwright/test";

/**
 * End-to-end check of Fetta A on a real Postgres and `next dev`. Without Resend the server prints
 * sign-in codes and invitation links; the tests read them from E2E_SERVER_LOG.
 * Needs DATABASE_URL (application role) and BETTER_AUTH_SECRET in the environment.
 */
const port = Number(process.env.E2E_PORT ?? 3100);
const log = process.env.E2E_SERVER_LOG ?? "/tmp/dev.log";
// CI runs the suite in two halves side by side (E2E_GROUP 1 and 2), split by time, not by count: the 3D and the
// model-to-quote walks take as long as all the rest (2026-12-22). Without E2E_GROUP everything runs.
const heavy = ["**/configure-3d.spec.ts", "**/fetta-a.spec.ts"];
const group = process.env.E2E_GROUP;

export default defineConfig({
  testDir: "./e2e",
  ...(group === "1" ? { testMatch: heavy } : group === "2" ? { testIgnore: heavy } : {}),
  timeout: 240_000,
  expect: { timeout: 30_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${port}`, trace: "off", screenshot: "only-on-failure" },
  webServer: {
    command: `sh -c "pnpm dev --port ${port} > ${log} 2>&1"`,
    url: `http://localhost:${port}/it`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
