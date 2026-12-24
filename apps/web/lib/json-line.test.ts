import { describe, expect, it } from "vitest";
import { jsonLine } from "./json-line";

const text = `{
  "model": {
    "note": "a \\"quoted\\" { brace",
    "rules": [
      { "id": "r1", "priority": 1 },
      {
        "id": "r2",
        "priority": "alta"
      }
    ]
  }
}`;

describe("the line of a value in a JSON file", () => {
  it("finds a value by its path", () => {
    expect(jsonLine(text, ["model", "rules", 1, "priority"])).toBe(8);
    expect(jsonLine(text, ["model", "rules", 0, "priority"])).toBe(5);
    expect(jsonLine(text, ["model", "note"])).toBe(3);
  });
  it("answers with what holds a value that is missing", () => {
    expect(jsonLine(text, ["model", "rules", 1, "label"])).toBe(6);
    expect(jsonLine(text, [])).toBe(1);
  });
});
