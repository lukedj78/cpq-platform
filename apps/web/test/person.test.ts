// F6.8.15: the check that a person sends the public forms, and who a request is counted for.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const checkBotId = vi.hoisted(() => vi.fn());
vi.mock("botid/server", () => ({ checkBotId }));

/** The module as it is on Vercel (`on`) or elsewhere: the switch is read when it loads. */
async function load(on: boolean) {
  vi.resetModules();
  vi.stubEnv("PERSON_CHECK", on ? "1" : "");
  return import("../lib/server/person");
}

beforeEach(() => {
  checkBotId.mockReset().mockResolvedValue({ isBot: false });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("is it a program", () => {
  it("asks Vercel, at the free level only", async () => {
    const { isProgram } = await load(true);
    expect(await isProgram()).toBe(false);
    expect(checkBotId).toHaveBeenCalledWith({ advancedOptions: { checkLevel: "basic" } });
    checkBotId.mockResolvedValue({ isBot: true });
    expect(await isProgram()).toBe(true);
  });

  it("lets the request through when the check can't answer, and doesn't ask outside Vercel", async () => {
    checkBotId.mockRejectedValue(new Error("no token"));
    expect(await (await load(true)).isProgram()).toBe(false);
    checkBotId.mockClear();
    expect(await (await load(false)).isProgram()).toBe(false);
    expect(checkBotId).not.toHaveBeenCalled();
  });

  it("covers the pages of the public forms, in both languages, and no page of the app", async () => {
    const { personCheckPaths } = await import("../lib/site/person-check");
    // As botid matches them: `*` is anything, slashes included.
    const covered = (path: string) =>
      personCheckPaths.some((p) => new RegExp(`^${p.path.split("*").join(".*")}$`).test(path));
    for (const path of ["/it/demo", "/en/contact", "/it/embed/valbrina/finestra"]) expect(covered(path)).toBe(true);
    for (const path of ["/it/app/requests", "/it/demo/widget", "/it"]) expect(covered(path)).toBe(false);
  });

  it("is asked by every server action the public can call to send something", () => {
    const app = join(import.meta.dirname, "..");
    const embed = join(app, "app/[locale]/(embed)");
    const actions = readdirSync(embed, { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith("actions.ts"))
      .map((f) => join(embed, f));
    expect(actions.length).toBeGreaterThan(0);
    for (const file of [...actions, join(app, "lib/site/send-request.ts")])
      expect(readFileSync(file, "utf8")).toContain("await isProgram()");
  });
});

describe("who sends", () => {
  it("is the first address, and for IPv6 its /64", async () => {
    const { senderAddress } = await load(false);
    const from = (ip: string) => senderAddress(new Headers({ "x-forwarded-for": ip }));
    expect(from("203.0.113.7, 10.0.0.1")).toBe("203.0.113.7");
    expect(from("2001:db8:1:2:aaaa::1")).toBe("2001:db8:1:2::/64");
    expect(from("2001:0DB8:1:2:bbbb:0:0:9")).toBe("2001:db8:1:2::/64");
    expect(from("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(senderAddress(new Headers())).toBeNull();
  });
});
