import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { packs } from "../sectors/export.ts";
import { compile, validateModel } from "../src/engine.ts";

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
    // ADR 0001 and "agnostic core + Industry Packs": src/ imports only itself and zod,
    // and sector knowledge lives in sectors/ as data.
    const dir = new URL("../src/", import.meta.url).pathname;
    const sectorWords = /finestr|serrament|pergol|tend[ae]\b|vetr|zanzar|infiss/i;
    const errors: string[] = [];
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".ts"))) {
      const text = readFileSync(dir + f, "utf8");
      for (const m of text.matchAll(/from\s+"([^"]+)"/g)) {
        const spec = m[1]!;
        if (!spec.startsWith("./") && spec !== "zod") errors.push(`${f}: imports "${spec}"`);
      }
      text.split("\n").forEach((line, i) => {
        if (sectorWords.test(line)) errors.push(`${f}:${i + 1}: ${line.trim()}`);
      });
    }
    expect(errors).toEqual([]);
  });
});
