// Health (F2.8): what the uptime check reads.
import { afterEach, describe, expect, it, vi } from "vitest";

const execute = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/db", () => ({ getDb: () => ({ execute }) }));

afterEach(() => {
  execute.mockReset();
  vi.restoreAllMocks();
});

describe("GET /api/health", () => {
  it("answers 200 when the database replies, and is never cached", async () => {
    execute.mockResolvedValue({ rows: [{ "?column?": 1 }] });
    const { GET } = await import("../app/api/health/route");
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toMatchObject({ status: "ok" });
  });

  it("answers 503 when the database does not, and logs the error without its address", async () => {
    execute.mockRejectedValue(new Error("connect ECONNREFUSED for owner@db.example.com"));
    const line = vi.spyOn(console, "error").mockImplementation(() => {});
    const { GET } = await import("../app/api/health/route");
    const res = await GET();
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ status: "down" });
    expect(line.mock.calls[0]?.[0]).toContain("health check failed");
    expect(line.mock.calls[0]?.[0]).not.toContain("owner@db.example.com");
  });
});
