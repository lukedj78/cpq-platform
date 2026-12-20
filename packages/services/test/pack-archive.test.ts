import { PACK_LIMITS } from "@cpq-platform/engine";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { ServiceError } from "../src/context.ts";
import { readPackArchive } from "../src/pack-archive.ts";

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    if (e instanceof ServiceError) return (e.details as { code: string }).code;
    throw e;
  }
  return "ok";
};

describe("readPackArchive (board P27)", () => {
  it("reads the files of a zip, at the root or in one folder", () => {
    const flat = zipSync({ "pack.json": strToU8("{}"), "a.model.json": strToU8("[]") });
    expect(readPackArchive(flat)).toEqual({ "pack.json": "{}", "a.model.json": "[]" });
    const folder = zipSync({ biciclette: { "pack.json": strToU8("{}"), "a.model.json": strToU8("[]") } });
    expect(readPackArchive(folder)).toEqual({ "pack.json": "{}", "a.model.json": "[]" });
  });

  it("drops macOS metadata and hidden files", () => {
    const z = zipSync({
      "pack.json": strToU8("{}"),
      ".DS_Store": strToU8("x"),
      __MACOSX: { "._pack.json": strToU8("x") },
    });
    expect(Object.keys(readPackArchive(z))).toEqual(["pack.json"]);
  });

  it("refuses what is not a pack archive", () => {
    expect(code(() => readPackArchive(strToU8("not a zip")))).toBe("not_zip");
    expect(code(() => readPackArchive(zipSync({})))).toBe("empty");
    expect(code(() => readPackArchive(zipSync({ "pack.json": new Uint8Array([0xff, 0xfe, 0x00]) })))).toBe("not_text");
    const many = Object.fromEntries(Array.from({ length: 65 }, (_, i) => [`f${i}.json`, strToU8("{}")]));
    expect(code(() => readPackArchive(zipSync(many)))).toBe("too_many");
  });

  it("refuses more than 5 MB once inflated, however well it compresses", () => {
    const big = strToU8(" ".repeat(PACK_LIMITS.totalBytes + 1));
    const z = zipSync({ "pack.json": big }, { level: 9 });
    expect(z.byteLength).toBeLessThan(100_000);
    expect(code(() => readPackArchive(z))).toBe("too_large");
  });
});
