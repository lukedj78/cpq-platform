import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

/**
 * The widget's agent bridge (ADR 0019) on the made-up Valbrina window: an agent names fields on steps that are not
 * open, and reads the price as data. Seeds Valbrina first (idempotent).
 */
test.beforeAll(() => {
  execFileSync(
    process.execPath,
    [
      "--experimental-transform-types",
      join(import.meta.dirname, "../../../packages/services/scripts/seed-valbrina.ts"),
    ],
    { env: process.env, stdio: "inherit" },
  );
});

type Act = { ok: boolean; error?: { step: number; message: string }; facts: Record<string, { value: unknown }> };
type Snap = { ref: string; component: string; label?: string; value?: unknown }[];
type Bridge = {
  act: (input: { steps: { ref: string; action: string; args?: unknown[] }[] }) => Promise<Act>;
  snapshot: () => Snap;
};

test("an agent fills fields on closed steps and reads the price as data", async ({ page }) => {
  await page.goto("/it/embed/valbrina/finestra");
  await page.waitForFunction(() => (window as unknown as { cpqAgent?: unknown }).cpqAgent, null, { timeout: 60_000 });
  // The window drawn in 3D on the customer's site too, above the step as on board H10 (F3.10.6).
  await expect(page.getByRole("main").locator('[data-slot="viewer-3d"]')).toHaveCount(1);
  await expect(page.locator('[data-slot="viewer-3d"]')).toHaveAttribute("data-status", /ready|unsupported/, {
    timeout: 90_000,
  });

  // "Materiale" is a closed step and a field on it; "Larghezza" is two steps on; then back to the first step.
  const r = await page.evaluate(() =>
    (window as unknown as { cpqAgent: Bridge }).cpqAgent.act({
      steps: [
        { ref: "Tipologia", action: "setValue", args: ["Due ante"] },
        { ref: "Materiale", action: "setValue", args: ["PVC"] },
        { ref: "Larghezza", action: "setValue", args: [1200] },
        { ref: "Altezza", action: "setValue", args: [1400] },
        // Its step first, as ui-sdk suggests for a name found in more than one place, with that step closed.
        { ref: "Materiale > Profilo", action: "setValue", args: ["PVC 82 mm"] },
        { ref: "Apertura", action: "setValue", args: ["Battente"] },
      ],
    }),
  );
  expect(r.error).toBeUndefined();
  expect(r.ok).toBe(true);
  const price = r.facts.price?.value as { amount: string; currency: string; vatIncluded: boolean } | undefined;
  expect(price).toMatchObject({ currency: "EUR", vatIncluded: true });
  expect(price?.amount).toMatch(/^\d+\.\d{2}$/);

  const snap = await page.evaluate(() => (window as unknown as { cpqAgent: Bridge }).cpqAgent.snapshot());
  // Fields are named by their attribute alone, never with the "proposed" badge.
  expect(snap.map((c) => c.label)).not.toContain("Apertura proposto");
  expect(snap.find((c) => c.label === "Materiale")?.value).toBe("pvc");
  expect(snap.find((c) => c.label === "Profilo")?.value).toBe("pvc_82");
  expect(snap.find((c) => c.component === "fact")).toMatchObject({ ref: "fact:price" });
});

test("the widget too asks only what the earlier choices leave open", async ({ page }) => {
  await page.goto("/it/embed/valbrina/finestra");
  const opening = page.getByRole("group", { name: "Apertura" });
  await page.getByRole("radio", { name: /^Due ante/ }).click();
  await expect(opening.getByRole("radio")).not.toHaveCount(0);
  await page.getByRole("radio", { name: /^Fisso/ }).click();
  await expect(opening).toHaveCount(0);
  // Not asked, still told.
  await expect(page.getByRole("complementary").getByText("Fissa", { exact: true })).toBeVisible();

  // The measures have their slider, with the field holding the same number; how many pieces is typed.
  await page.getByRole("button", { name: "Avanti" }).filter({ visible: true }).click();
  await page.getByRole("button", { name: "Avanti" }).filter({ visible: true }).click();
  const slider = page.getByRole("slider", { name: /^Larghezza/ });
  await slider.focus();
  await page.keyboard.press("End");
  await expect(page.getByRole("textbox", { name: /^Larghezza/ })).toHaveValue("3.500");
  await expect(page.getByRole("slider", { name: "Quantità" })).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath("widget.png") });

  // F6.8.6 (board H9): the configuration as a link; whoever opens it finds the same choices.
  await page.getByRole("complementary").getByRole("button", { name: "Condividi" }).click();
  const link = await page.getByRole("textbox", { name: "Link alla configurazione" }).inputValue();
  expect(link).toContain("/it/embed/valbrina/finestra?cpq=");
  await expect(page.getByRole("dialog", { name: "Condividi la configurazione" })).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: test.info().outputPath("widget-condividi.png") });
  await page.keyboard.press("Escape");
  const other = await page.context().newPage();
  await other.goto(link);
  await expect(other.getByRole("complementary").getByText("Fissa", { exact: true })).toBeVisible();
  await expect(other.getByRole("complementary").getByText("3.500", { exact: true })).toBeVisible();
  await other.close();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: test.info().outputPath("widget-tel.png") });
});
