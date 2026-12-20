/**
 * Localized messages (roadmap F1.6.2): a constraint or rule may say its message in several languages;
 * the engine keeps the model's own language as `message` and hands every translation along.
 */
import { describe, expect, it } from "vitest";
import { E } from "../src/ast.ts";
import { compile, evaluate, explanationText } from "../src/engine.ts";
import { type ProductModelInput, ProductModelSchema, textIn, withTextIn } from "../src/schema.ts";

const model: ProductModelInput = {
  schemaVersion: 1,
  id: "door",
  version: 1,
  label: "Door",
  attributes: [
    { id: "width", type: "integer", min: 500, max: 8000 },
    { id: "glass", type: "boolean" },
  ],
  constraints: [
    {
      id: "max_glass",
      severity: "hard",
      expr: E.implies(E.ref("glass"), E.cmp("<=", E.ref("width"), E.lit(4000))),
      message: { it: "Con il vetro la larghezza massima è 4 m", en: "With glass the width is at most 4 m" },
    },
    {
      id: "wide",
      severity: "soft",
      expr: E.cmp("<=", E.ref("width"), E.lit(6000)),
      message: "Oltre 6 m serve il montante",
    },
  ],
};

describe("localized messages", () => {
  it("explains in the model's own language and in the one asked for", () => {
    const cm = compile(model);
    const ev = evaluate(cm, { width: 7000, glass: true });
    const hard = ev.violations[0];
    expect(hard?.message).toBe("Con il vetro la larghezza massima è 4 m");
    expect(hard && explanationText(hard, "en")).toBe("With glass the width is at most 4 m");
    expect(hard && explanationText(hard, "de")).toBe("Con il vetro la larghezza massima è 4 m");
    const soft = evaluate(cm, { width: 7000, glass: false }).warnings[0];
    expect(soft && explanationText(soft, "en")).toBe("Oltre 6 m serve il montante");
    expect(soft?.messages).toBeUndefined();
  });

  it("reads a regional language as its base and writes one language keeping the others", () => {
    const text = { it: "ciao", en: "hello" };
    expect(textIn(text, "en-GB")).toBe("hello");
    expect(textIn("solo", "en")).toBe("solo");
    expect(withTextIn(text, "en", "hi")).toEqual({ it: "ciao", en: "hi" });
    expect(withTextIn("ciao", "en", "hello")).toBe("hello");
  });

  it("refuses an empty translation map", () => {
    const bad = { ...model, constraints: [{ ...model.constraints![0]!, message: {} }] };
    expect(ProductModelSchema.safeParse(bad).success).toBe(false);
  });
});
