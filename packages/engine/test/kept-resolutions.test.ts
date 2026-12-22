import { describe, expect, it } from "vitest";
import { compile, evaluate, offeredOptions, resolve } from "../src/engine.ts";
import type { Selections } from "../src/schema.ts";
import { randomWalk } from "../src/walk.ts";
import { windowCm } from "./helpers.ts";

const windowModel = windowCm();

describe("kept resolutions", () => {
  it("give what a model that has resolved nothing yet gives, whatever was asked before", () => {
    const asked: Selections[] = [];
    for (let seed = 1; seed <= 25; seed++) asked.push(...randomWalk(windowModel, seed).steps.map((s) => s.selections));
    // More than a model keeps, twice over: some answers come back kept, some are worked out again.
    for (const s of [...asked, ...asked.reverse()]) {
      const fresh = compile(windowModel.model);
      for (const skipDefaults of [false, true])
        expect(resolve(windowModel, s, { skipDefaults })).toEqual(resolve(fresh, s, { skipDefaults }));
      expect(evaluate(windowModel, s)).toEqual(evaluate(fresh, s));
      expect(offeredOptions(windowModel, s)).toEqual(offeredOptions(fresh, s));
    }
  });

  it("don't mix up selections that look alike", () => {
    const id = windowModel.attrs[0]?.def.id ?? "";
    const wrong = (v: unknown) => resolve(windowModel, { [id]: v } as Selections).selectionErrors[0]?.message;
    expect(wrong(undefined)).toContain("undefined");
    expect(wrong("null")).toContain('"null"');
    expect(wrong(Number.NaN)).toContain("value null");
  });
});
