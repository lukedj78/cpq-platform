import { describe, expect, it } from "vitest";
import { readNumber } from "../lib/model/number";

describe("readNumber", () => {
  it.each([
    ["1.300", "it", 1300],
    ["1.200.000", "it", 1_200_000],
    ["1.200,5", "it", 1200.5],
    ["1,5", "it", 1.5],
    ["1.5", "it", 1.5],
    ["1300 mm", "it", 1300],
    ["-5", "it", -5],
    ["1,300", "en", 1300],
    ["1,300.5", "en", 1300.5],
    ["1.300", "en", 1.3],
  ])("reads %s in %s as %d", (text, locale, n) => expect(readNumber(text, locale)).toBe(n));

  it("tells nothing typed from no number", () => {
    expect(readNumber("  ", "it")).toBeUndefined();
    expect(readNumber("abc", "it")).toBeNaN();
    expect(readNumber("1.2.3", "it")).toBeNaN();
  });
});
