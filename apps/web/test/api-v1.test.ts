// REST API v1 (F6.1): every route is in the OpenAPI description.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { openapi } from "../lib/api/openapi";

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
      // The description itself, and the JSON 404 for addresses no route serves.
      if (path === "/openapi.json" || path === "/[...path]") continue;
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
});
