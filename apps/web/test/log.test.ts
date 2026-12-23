import { describe, expect, it } from "vitest";
import { errorFields, logLine, maskText, requestIdOf, scrub } from "../lib/server/log";

describe("structured logs without personal data (F2.8)", () => {
  it("masks email addresses and tokens in free text", () => {
    expect(maskText("invio a mario.rossi@example.it fallito")).toBe("invio a [email] fallito");
    expect(maskText("Authorization: Bearer abc.def-123")).toBe("Authorization: Bearer [token]");
    expect(maskText("chiave cpq_live_1234567890 rifiutata")).toBe("chiave [secret] rifiutata");
  });

  it("drops personal and secret keys at any depth", () => {
    expect(
      scrub({ organizationId: "org-1", customer: { email: "a@b.it", phone: "02 555", vat: "IT0198" }, token: "x" }),
    ).toEqual({
      organizationId: "org-1",
      customer: { email: "[redacted]", phone: "[redacted]", vat: "IT0198" },
      token: "[redacted]",
    });
  });

  it("writes one JSON line with the error's name, masked message and digest", () => {
    const e = Object.assign(new TypeError("no quote for luca@example.com"), { digest: "123" });
    const line = JSON.parse(
      logLine("error", "request failed", { requestId: "r-1", ...errorFields(e) }, new Date("2026-12-22T22:00:00Z")),
    );
    expect(line).toMatchObject({
      time: "2026-12-22T22:00:00.000Z",
      level: "error",
      message: "request failed",
      requestId: "r-1",
      error: { name: "TypeError", message: "no quote for [email]", digest: "123" },
    });
  });

  it("takes the request id the edge gave, else makes one", () => {
    expect(requestIdOf({ "x-request-id": "abc" })).toBe("abc");
    expect(requestIdOf(new Headers({ "x-vercel-id": "fra1::xyz" }))).toBe("fra1::xyz");
    expect(requestIdOf({})).toMatch(/^[0-9a-f-]{36}$/);
  });
});
