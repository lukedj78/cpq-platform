import { context, trace } from "@opentelemetry/api";
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import { BasicTracerProvider, InMemorySpanExporter, SimpleSpanProcessor } from "@opentelemetry/sdk-trace-base";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { traced } from "../src/trace.ts";

const spans = new InMemorySpanExporter();

beforeAll(() => {
  context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable());
  trace.setGlobalTracerProvider(new BasicTracerProvider({ spanProcessors: [new SimpleSpanProcessor(spans)] }));
});
afterAll(() => {
  trace.disable();
  context.disable();
});

describe("traced (F2.8)", () => {
  it("returns what the function returns and ends one span with its attributes", () => {
    spans.reset();
    expect(traced("work", { "cpq.n": 2 }, (span) => (span.setAttribute("cpq.ok", true), 7))).toBe(7);
    const [s] = spans.getFinishedSpans();
    expect(s?.name).toBe("work");
    expect(s?.attributes).toMatchObject({ "cpq.n": 2, "cpq.ok": true });
  });

  it("waits for a promise before ending the span", async () => {
    spans.reset();
    await expect(traced("later", {}, async () => "done")).resolves.toBe("done");
    expect(spans.getFinishedSpans().map((s) => s.name)).toEqual(["later"]);
  });

  it("rethrows, marks the span as failed and keeps the error's message out of it", async () => {
    spans.reset();
    expect(() =>
      traced("boom", {}, () => {
        throw new TypeError("mario.rossi@example.com");
      }),
    ).toThrow("mario.rossi@example.com");
    await expect(traced("async boom", {}, async () => Promise.reject(new Error("secret")))).rejects.toThrow("secret");
    const finished = spans.getFinishedSpans();
    expect(finished.map((s) => s.status.code)).toEqual([2, 2]);
    expect(JSON.stringify(finished.map((s) => s.events))).not.toMatch(/mario|secret/);
  });
});
