import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compile, validateModel } from "../src/engine.js";
import { packs } from "../sectors/export.js";

const root = new URL("../sectors/json/", import.meta.url).pathname;

describe("sector packs are data", () => {
  it.each(Object.entries(packs))("%s is committed JSON in sync with its source", (path, data) => {
    expect(JSON.parse(readFileSync(root + path, "utf8"))).toEqual(JSON.parse(JSON.stringify(data)));
  });

  it("models load from the JSON files alone", () => {
    for (const path of Object.keys(packs).filter((p) => p.endsWith(".model.json"))) {
      const cm = compile(JSON.parse(readFileSync(root + path, "utf8")));
      expect(validateModel(cm).ok).toBe(true);
    }
  });

  it("engine boundary: no framework or sector imports, no sector vocabulary in src/", () => {
    expect(() => execFileSync("npx", ["tsx", "bench/check-imports.ts"], { cwd: new URL("..", import.meta.url).pathname })).not.toThrow();
  });
});
