/**
 * What an organization's eve may spend in a month (board P24 «Budget», roadmap F2.12.8). The platform sets one figure
 * for every tenant; eve's own cost rows (eve-runs.ts, F4.1.5) say how much is gone. Past it eve stops until the next
 * month, on the platform's model and on the organization's own key alike; the app, the engine, prices and quotes go on.
 */
import { type Db, schema, withTenant } from "@cpq-platform/db";
import { and, eq, gte, sql } from "drizzle-orm";
import { ServiceError } from "./context.ts";
import { startOfMonth } from "./eve-runs.ts";
import { type AiSettings, platformSettingsService } from "./platform-settings.ts";

const { eveRuns } = schema;

export interface EveBudget {
  /** US dollars; null: no limit. */
  limit: number | null;
  spentMicros: number;
  /** eve must not call a model until the month ends. */
  stopped: boolean;
}

/** The figures alone: a budget stops eve only when the platform chose so. */
export function budgetOf(settings: AiSettings, spentMicros: number): EveBudget {
  const limit = settings.monthlyBudget === 0 ? null : settings.monthlyBudget;
  return {
    limit,
    spentMicros,
    stopped: limit !== null && settings.atBudget === "stop" && spentMicros >= limit * 1_000_000,
  };
}

export const eveBudgetService = {
  /** This month's spend against the budget, for the organization the caller already belongs to. */
  async of(db: Db, organizationId: string, now = new Date()): Promise<EveBudget> {
    const settings = await platformSettingsService.aiForApp(db);
    if (settings.monthlyBudget === 0) return budgetOf(settings, 0);
    const [row] = await withTenant(db, { organizationId }, (tx) =>
      tx
        .select({ micros: sql<string>`coalesce(sum(${eveRuns.costMicros}), 0)` })
        .from(eveRuns)
        .where(
          and(
            eq(eveRuns.organizationId, organizationId),
            eq(eveRuns.currency, "USD"),
            gte(eveRuns.createdAt, startOfMonth(now)),
          ),
        ),
    );
    return budgetOf(settings, Number(row?.micros ?? 0));
  },

  /** Before a model call: refuses with `forbidden` once the month's budget is spent. */
  async require(db: Db, organizationId: string, now = new Date()): Promise<void> {
    if ((await this.of(db, organizationId, now)).stopped)
      throw new ServiceError("forbidden", "eve's budget for this month is spent", { reason: "budget" });
  },
};
