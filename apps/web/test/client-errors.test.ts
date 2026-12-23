// F2.8.1: browser errors reach the server's log as a pattern and a masked text, never a person's data.
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/client-errors/route";
import { pagePattern, readReport } from "../lib/client-errors";

describe("browser errors", () => {
  afterEach(() => vi.restoreAllMocks());

  it("keeps the page as a pattern: no ids, tokens, query or hash", () => {
    expect(pagePattern("/it/app/quotes/3f9c2a7e-1b2d/edit?token=abc#x")).toBe("/it/app/quotes/:id/edit");
    expect(pagePattern("/it/embed/aurora/pb_300")).toBe("/it/embed/aurora/pb_300");
    expect(pagePattern("/it/app/quotes/PR-2026-0412")).toBe("/it/app/quotes/:id");
    expect(pagePattern("/it/invite/aBcDeFgHiJkLmNoPqRsTuVwXyZ")).toBe("/it/invite/:id");
  });

  it("reads only the known fields, bounded, and refuses anything else", () => {
    expect(
      readReport({ kind: "error", name: "TypeError", message: "x is undefined", page: "/it/app", extra: 1 }),
    ).toEqual({ kind: "error", name: "TypeError", message: "x is undefined", page: "/it/app" });
    expect(readReport({ kind: "other" })).toBeNull();
    expect(readReport("nope")).toBeNull();
    expect(readReport({ kind: "error", message: "m".repeat(5000) })?.message).toHaveLength(500);
  });

  it("writes one masked line and answers 204, whatever it gets", async () => {
    const lines: string[] = [];
    vi.spyOn(console, "error").mockImplementation((line: string) => void lines.push(line));
    const post = (body: string) => POST(new Request("http://x/api/client-errors", { method: "POST", body }));
    expect(
      (
        await post(
          JSON.stringify({
            kind: "error",
            name: "Error",
            message: "sent to sara@x.it",
            page: "/it/app/customers/c1234567",
          }),
        )
      ).status,
    ).toBe(204);
    expect((await post("not json")).status).toBe(204);
    expect((await post("x".repeat(5000))).status).toBe(204);
    expect(lines).toHaveLength(1);
    const line = JSON.parse(lines[0] as string);
    expect(line).toMatchObject({ level: "error", message: "browser error", page: "/it/app/customers/:id" });
    expect(line.error.message).toBe("sent to [email]");
  });
});
