import { describe, expect, it } from "vitest";
import { eveRunsService as runs } from "../src/eve-runs.ts";
import { publishedDoor } from "./fixtures.ts";
import { code, ctx, modeler, organizations, owner, sales, setup } from "./harness.ts";

const dec = new Date("2026-12-20T09:00:00Z");

describe("eve's work and its cost (F9, F4.1.5)", () => {
  it("records a piece of work, where it stands and what came of it, newest first", async () => {
    const db = await setup();
    await organizations(db, "org-a");
    const { product } = await publishedDoor(db);
    const a = await runs.start(db, modeler, { kind: "tests", productId: product.id, subject: "da Porta v1" }, dec);
    await runs.update(db, modeler, a.id, { status: "done", result: { tests: 8 } }, dec);
    const later = new Date(dec.getTime() + 60_000);
    const b = await runs.start(
      db,
      owner,
      { kind: "conversation", productId: product.id, subject: "«togli RAL 9005»" },
      later,
    );
    await runs.update(db, owner, b.id, { status: "awaiting", result: { commands: 3 } }, later);

    const list = await runs.list(db, modeler);
    expect(list.map((r) => [r.kind, r.status, r.subject, r.result, r.product?.key])).toEqual([
      ["conversation", "awaiting", "«togli RAL 9005»", { commands: 3 }, "porta"],
      ["tests", "done", "da Porta v1", { tests: 8 }, "porta"],
    ]);
  });

  it("adds each model call's tokens and cost, and sums the month per currency", async () => {
    const db = await setup();
    await organizations(db, "org-a");
    const a = await runs.start(db, modeler, { kind: "documents", subject: "listino_2027.pdf" }, dec);
    await runs.update(
      db,
      modeler,
      a.id,
      { status: "paused", result: { proposals: 12, questions: 2, documents: 2 } },
      dec,
    );
    const usage = {
      model: "claude-sonnet-5-6",
      inputTokens: 1000,
      outputTokens: 200,
      costMicros: 15_000_000,
      currency: "USD",
    };
    await runs.addUsage(db, modeler, a.id, usage);
    await runs.addUsage(db, modeler, a.id, { ...usage, costMicros: 5_200_000 });
    expect(await code(runs.addUsage(db, modeler, a.id, { ...usage, currency: "EUR" }))).toBe("invalid");
    // Last month's work counts for what waits, not for this month's documents and cost.
    const nov = await runs.start(
      db,
      modeler,
      { kind: "documents", subject: "vecchio.pdf" },
      new Date("2026-11-30T09:00:00Z"),
    );
    await runs.update(db, modeler, nov.id, { status: "awaiting", result: { documents: 5, questions: 1 } });
    await runs.addUsage(db, modeler, nov.id, { ...usage, costMicros: 9_000_000 });

    expect(await runs.summary(db, modeler, dec)).toEqual({
      awaiting: 1,
      openQuestions: 3,
      documentsThisMonth: 2,
      costThisMonth: [{ currency: "USD", micros: 20_200_000 }],
    });
  });

  it("is for who changes models, inside one organization, and takes counts only", async () => {
    const db = await setup();
    await organizations(db, "org-a", "org-b");
    const a = await runs.start(db, modeler, { kind: "interview", subject: "con Marco Bianchi" }, dec);
    expect(await code(runs.list(db, sales))).toBe("forbidden");
    expect(await code(runs.start(db, sales, { kind: "interview", subject: "x" }))).toBe("forbidden");
    const other = ctx("u-b", "owner", "org-b");
    expect(await runs.list(db, other)).toEqual([]);
    expect(await code(runs.update(db, other, a.id, { status: "done" }))).toBe("not_found");
    expect(await code(runs.update(db, modeler, a.id, { result: { tests: -1 } }))).toBe("invalid");
    expect(await code(runs.update(db, modeler, a.id, { result: { price: 3 } }))).toBe("invalid");
    expect(await code(runs.update(db, modeler, a.id, { status: "published" }))).toBe("invalid");
    expect(await code(runs.start(db, modeler, { kind: "publish", subject: "x" }))).toBe("invalid");
    expect(await code(runs.start(db, modeler, { kind: "tests", subject: "x", productId: "nope" }))).toBe("not_found");
  });

  it("keeps a conversation's changes on one row per session and product: proposed waits, applied is done", async () => {
    const db = await setup();
    await organizations(db, "org-a");
    const { product } = await publishedDoor(db);
    const at = { session: "s1", productId: product.id };
    const a = await runs.noteConversation(db, modeler, { ...at, summary: "Toglie RAL 9005", event: "proposed" }, dec);
    await runs.noteConversation(db, modeler, { ...at, event: "applied" }, dec);
    await runs.noteConversation(db, modeler, { ...at, summary: "Aggiunge RAL 7016", event: "proposed" }, dec);
    const other = await runs.noteConversation(db, modeler, { ...at, session: "s2", event: "proposed" }, dec);
    expect(other.id).not.toBe(a.id);
    const row = (await runs.list(db, modeler)).find((r) => r.id === a.id);
    expect(row).toMatchObject({
      kind: "conversation",
      status: "awaiting",
      subject: "Aggiunge RAL 7016",
      result: { proposals: 2, commands: 1 },
    });
    expect(
      await code(runs.noteConversation(db, modeler, { session: "s3", productId: "nope", event: "proposed" })),
    ).toBe("not_found");
  });

  it("adds a session's model calls on its own cost row: counted in the month, not listed as work", async () => {
    const db = await setup();
    await organizations(db, "org-a");
    const call = { session: "s1", inputTokens: 1200, outputTokens: 300, costUsd: 0.0123 };
    await runs.noteUsage(db, modeler, call, dec);
    await runs.noteUsage(db, owner, { ...call, costUsd: 0.0002 }, dec);
    await runs.noteUsage(db, modeler, { ...call, session: "s2", costUsd: 0 }, dec);
    expect(await runs.list(db, modeler)).toEqual([]);
    expect((await runs.summary(db, modeler, dec)).costThisMonth).toEqual([{ currency: "USD", micros: 12_500 }]);
    expect(await code(runs.noteUsage(db, modeler, { ...call, inputTokens: -1 }))).toBe("invalid");
    expect(await code(runs.noteUsage(db, modeler, { ...call, costUsd: "1" }))).toBe("invalid");
    expect(await code(runs.noteUsage(db, sales, call))).toBe("forbidden");
  });
});
