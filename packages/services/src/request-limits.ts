/**
 * F6.8.15: how many requests the public forms take in an hour, counted in the database so every server instance sees
 * the same count. The rows live in Better Auth's `rate_limit` table under their own keys, with the end of their hour as
 * `last_request`: Better Auth's own pruning, which deletes rows whose last request is long past, leaves them alone
 * until that hour is over and clears them afterwards.
 */
import { type Db, schema, type Tx } from "@cpq-platform/db";
import { sql } from "drizzle-orm";

const { rateLimit } = schema;
const HOUR = 3_600_000;

/** Requests one address may send to the platform's own forms (boards A2, A10) in an hour, and all of them together. */
export const PUBLIC_FORM_PER_ADDRESS = 5;
export const PUBLIC_FORM_PER_HOUR = 60;

/** Counts one more for `key` and says whether its hour, which starts at the first one, still allows it. */
export async function countInHour(db: Db | Tx, key: string, max: number, now = Date.now()): Promise<boolean> {
  const over = sql`${rateLimit.lastRequest} <= ${now}`;
  const [row] = await db
    .insert(rateLimit)
    .values({ id: crypto.randomUUID(), key, count: 1, lastRequest: now + HOUR })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`case when ${over} then 1 else ${rateLimit.count} + 1 end`,
        lastRequest: sql`case when ${over} then ${now + HOUR} else ${rateLimit.lastRequest} end`,
      },
    })
    .returning({ count: rateLimit.count });
  return (row?.count ?? 1) <= max;
}

export const requestLimitService = {
  /** One request on the platform's own forms: `sender` when that address is over its limit, `all` when the site is. */
  async takePublicForm(db: Db, address: string | null, now = Date.now()): Promise<"ok" | "sender" | "all"> {
    if (!(await countInHour(db, `public-form|${address ?? "unknown"}`, PUBLIC_FORM_PER_ADDRESS, now))) return "sender";
    return (await countInHour(db, "public-form", PUBLIC_FORM_PER_HOUR, now)) ? "ok" : "all";
  },
};
