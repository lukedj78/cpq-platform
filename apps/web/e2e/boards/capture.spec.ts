/**
 * Renders the built screens with the boards' data, desktop (1440×900) and phone (390×844), into
 * BOARDS_OUT (default /tmp/boards), for `board_check.py record`. Runs only with BOARDS=1:
 *   BOARDS=1 pnpm --filter @cpq-platform/web e2e e2e/boards
 */
import { test } from "@playwright/test";

const out = process.env.BOARDS_OUT ?? "/tmp/boards";
const sizes = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } } as const;

test.skip(!process.env.BOARDS, "board captures run only with BOARDS=1");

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
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
      await page.mouse.move(0, 0);
      await page.screenshot({ path: `${out}/${id}-${variant}.png` });
      await page.close();
    }
  }
});
