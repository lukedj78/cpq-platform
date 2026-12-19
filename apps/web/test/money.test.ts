import { describe, expect, it } from "vitest";
import { formatMinor, minorToInput, toMinor } from "../lib/model/money";

describe("money", () => {
  it.each([
    ["1250", "125000"],
    ["1250,5", "125050"],
    ["1.250,50", "125050"],
    ["1,250.50", "125050"],
    ["0,07", "7"],
    ["-12,30", "-1230"],
  ])("%s → %s", (input, minor) => expect(toMinor(input)).toBe(minor));

  it("round-trips through the input field", () => {
    for (const m of ["0", "7", "125050", "-1230"]) expect(toMinor(minorToInput(m))).toBe(m);
  });

  it("refuses what is not money", () => {
    expect(toMinor("abc")).toBeNull();
    expect(toMinor("")).toBeNull();
  });

  it("formats without floats", () => {
    expect(formatMinor("1250050", "EUR", "it-IT")).toMatch(/12\.500,50/);
    expect(formatMinor("9007199254740993", "EUR", "en-US")).toContain("90,071,992,547,409.93");
  });
});
