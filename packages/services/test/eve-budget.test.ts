// Board P24 (F2.12.8): the platform's settings for eve, and the month's budget eve stops at.
import { schema } from "@cpq-platform/db";
import { describe, expect, it } from "vitest";
import { eveBudgetService as budget } from "../src/eve-budget.ts";
import { eveRunsService as runs } from "../src/eve-runs.ts";
import { listCostMicros } from "../src/eve-versions.ts";
import type { PlatformContext } from "../src/platform.ts";
import { aiDefaults, platformSettingsService as settings } from "../src/platform-settings.ts";
import { code, ctx, modeler, organizations, setup } from "./harness.ts";

const operator: PlatformContext = { userId: "op-luca", role: "platform-owner" };
const support: PlatformContext = { userId: "op-anna", role: "support" };
const dec = new Date("2026-12-20T09:00:00Z");

async function seeded() {
  const db = await setup();
  await db.insert(schema.user).values({ id: "op-luca", name: "luca", email: "luca@example.test" });
  await organizations(db, "org-a", "org-b");
  return db;
}
const spend = (db: Awaited<ReturnType<typeof setup>>, who: typeof modeler, costUsd: number, at = dec) =>
  runs.noteUsage(db, who, { session: `s-${at.getTime()}`, inputTokens: 1, outputTokens: 1, costUsd }, at);

describe("platform settings: AI and eve (P24)", () => {
  it("reads the defaults, saves what the operator chose, and refuses what is not on offer", async () => {
    const db = await seeded();
    expect(await settings.aiForApp(db)).toEqual(aiDefaults);
    const next = { version: "2026.12", ownKeys: false, monthlyBudget: 200, atBudget: "continue" };
    await settings.update(db, operator, "ai", next, dec);
    expect(await settings.aiForApp(db)).toEqual(next);
    expect(await code(settings.update(db, support, "ai", next))).toBe("forbidden");
    for (const wrong of [
      { version: "2030.01" },
      { ownKeys: "yes" },
      { monthlyBudget: 1 },
      { monthlyBudget: "200" },
      { atBudget: "explode" },
    ])
      await expect(settings.update(db, operator, "ai", { ...next, ...wrong })).rejects.toThrow(
        Object.keys(wrong)[0] as string,
      );
  });
});

describe("eve's monthly budget (P24)", () => {
  it("stops eve at the budget, for that organization and that month only", async () => {
    const db = await seeded();
    await spend(db, modeler, 99.99);
    expect(await budget.of(db, "org-a", dec)).toEqual({ limit: 100, spentMicros: 99_990_000, stopped: false });
    await spend(db, modeler, 0.01, new Date(dec.getTime() + 1000));
    expect((await budget.of(db, "org-a", dec)).stopped).toBe(true);
    expect(await code(budget.require(db, "org-a", dec))).toBe("forbidden");
    // Another tenant, and next month, start from nothing.
    await spend(db, ctx("u-b", "modeler", "org-b"), 1);
    expect(await budget.of(db, "org-b", dec)).toMatchObject({ spentMicros: 1_000_000, stopped: false });
    expect(await code(budget.require(db, "org-a", new Date("2027-01-01T00:00:00Z")))).toBe("ok");
  });

  it("goes on past it when the platform chose so, or set no limit", async () => {
    const db = await seeded();
    await spend(db, modeler, 500);
    await settings.update(db, operator, "ai", { ...aiDefaults, atBudget: "continue" }, dec);
    expect(await budget.of(db, "org-a", dec)).toMatchObject({ limit: 100, stopped: false });
    await settings.update(db, operator, "ai", { ...aiDefaults, monthlyBudget: 0 }, dec);
    expect(await budget.of(db, "org-a", dec)).toMatchObject({ limit: null, stopped: false });
  });
});

describe("a model call at list price (F4.1.5)", () => {
  const tokens = {
    inputTokens: 1_000_000,
    outputTokens: 100_000,
    cacheReadTokens: 500_000,
    cacheWriteTokens: 100_000,
  };
  it("counts new input, output and the cache each at its own price", () => {
    // 400k new at 2 $, 100k out at 10 $, 500k read at 0.10 $, 100k written at 2.50 $.
    expect(listCostMicros("claude-sonnet-5-6", tokens)).toBe(800_000 + 1_000_000 + 50_000 + 250_000);
  });
  it("counts a model it does not know as the dearest", () => {
    expect(listCostMicros("claude-next", tokens)).toBeGreaterThan(listCostMicros("claude-opus-5-6", tokens));
  });
});
