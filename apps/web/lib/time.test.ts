import { describe, expect, it } from "vitest";
import { ago } from "./time";

describe("ago", () => {
  const now = Date.parse("2026-12-19T12:00:00Z");
  const before = (ms: number) => new Date(now - ms);
  it("says it the way the boards do", () => {
    expect(ago(before(2 * 3_600_000), "it", now)).toBe("2 ore fa");
    expect(ago(before(26 * 3_600_000), "it", now)).toBe("ieri");
    expect(ago(before(3 * 86_400_000), "it", now)).toBe("3 giorni fa");
    expect(ago(before(10_000), "it", now)).toBe("questo minuto");
  });
});
