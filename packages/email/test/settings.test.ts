// Board P23: the console's sender over EMAIL_FROM, always on the sending domain.
import { describe, expect, it } from "vitest";
import { parseFrom, senderOf, sendingDomain } from "../src/settings.ts";

const emailDefaults = { senderName: "", senderAddress: "" };

const env = { EMAIL_FROM: "CPQ Platform <no-reply@mail.example.test>" };

describe("email settings", () => {
  it("reads EMAIL_FROM with or without a name", () => {
    expect(parseFrom(env.EMAIL_FROM)).toEqual({ name: "CPQ Platform", address: "no-reply@mail.example.test" });
    expect(parseFrom("solo@example.test")).toEqual({ name: "", address: "solo@example.test" });
    expect(sendingDomain(env)).toBe("mail.example.test");
  });

  it("keeps EMAIL_FROM until the console sets a sender", () => {
    expect(senderOf(env, emailDefaults)).toBe("CPQ Platform <no-reply@mail.example.test>");
    expect(senderOf(env, { ...emailDefaults, senderName: 'Serrature "Cloud"' })).toBe(
      "Serrature Cloud <no-reply@mail.example.test>",
    );
    expect(senderOf(env, { ...emailDefaults, senderAddress: "ciao@mail.example.test" })).toBe(
      "CPQ Platform <ciao@mail.example.test>",
    );
  });
});
