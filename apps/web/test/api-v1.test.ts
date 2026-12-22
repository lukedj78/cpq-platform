// REST API v1 (F6.1): every route is in the OpenAPI description, and the rate limit counts per key and window.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { openapi } from "../lib/api/openapi";
import { RATE_LIMIT, takeRequest } from "../lib/server/rate-limit";

const root = join(import.meta.dirname, "..", "app", "api", "v1");

function routes(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? routes(path) : name === "route.ts" ? [path] : [];
  });
}

describe("API v1", () => {
  it("describes every route and method in OpenAPI", () => {
    const described = openapi.paths as Record<string, Record<string, unknown>>;
    const found: string[] = [];
    for (const file of routes(root)) {
      const path = `/${relative(root, join(file, "..")).replaceAll("\\\\", "/")}`.replace(/\[(\w+)\]/g, "{$1}");
      if (path === "/openapi.json") continue;
      for (const [, method] of readFileSync(file, "utf8").matchAll(/export const (GET|POST|PATCH|PUT|DELETE)\b/g)) {
        found.push(`${method} ${path}`);
        expect(described[path]?.[(method as string).toLowerCase()], `${method} ${path}`).toBeDefined();
      }
    }
    const listed = Object.entries(described).flatMap(([p, ops]) =>
      Object.keys(ops).map((m) => `${m.toUpperCase()} ${p}`),
    );
    expect(found.sort()).toEqual(listed.sort());
  });

  it("allows a key its requests per window, then refuses until the next one", () => {
    const t = 1_000_000_020_000;
    for (let i = 0; i < RATE_LIMIT.requests; i++) expect(takeRequest("k1", t).ok).toBe(true);
    const over = takeRequest("k1", t);
    expect(over.ok).toBe(false);
    expect(over.headers["ratelimit-remaining"]).toBe("0");
    expect(takeRequest("k2", t).ok).toBe(true);
    expect(takeRequest("k1", t + RATE_LIMIT.windowSeconds * 1000).ok).toBe(true);
  });
});
