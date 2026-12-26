// F6.8.15: the public forms' requests, counted in the database for every server instance.
import { schema } from "@cpq-platform/db";
import { expect, it } from "vitest";
import {
  countInHour,
  PUBLIC_FORM_PER_ADDRESS,
  PUBLIC_FORM_PER_HOUR,
  requestLimitService as r,
} from "../src/request-limits.ts";
import { setup } from "./harness.ts";

const HOUR = 3_600_000;
const t0 = 1_798_000_000_000;

it("counts an hour from the first request, then starts again", async () => {
  const db = await setup();
  const take = (now: number) => countInHour(db, "a", 2, now);
  expect([await take(t0), await take(t0 + 1), await take(t0 + 2)]).toEqual([true, true, false]);
  expect(await take(t0 + HOUR - 1)).toBe(false);
  expect(await take(t0 + HOUR)).toBe(true);
  // The row's time is its hour's end: Better Auth's pruning of old rows can't free it early.
  const [row] = await db.select().from(schema.rateLimit);
  expect(row).toMatchObject({ key: "a", count: 1, lastRequest: t0 + 2 * HOUR });
});

it("two requests at once are both counted", async () => {
  const db = await setup();
  const taken = await Promise.all([1, 2, 3].map(() => countInHour(db, "a", 2, t0)));
  expect(taken.filter(Boolean)).toHaveLength(2);
});

it("the platform's forms stop an address, then everyone", async () => {
  const db = await setup();
  for (let i = 0; i < PUBLIC_FORM_PER_ADDRESS; i++) expect(await r.takePublicForm(db, "x", t0)).toBe("ok");
  expect(await r.takePublicForm(db, "x", t0)).toBe("sender");
  // What an address over its limit sends doesn't use up the site's.
  for (let i = PUBLIC_FORM_PER_ADDRESS; i < PUBLIC_FORM_PER_HOUR; i++)
    expect(await r.takePublicForm(db, `y${i}`, t0)).toBe("ok");
  expect(await r.takePublicForm(db, "z", t0)).toBe("all");
});
