// Boards C7, C29: what the activity register writes when the organization's people change.
import { describe, expect, it } from "vitest";
import { agentEvent, maskIp, memberEvent, sessionSource } from "../src/member-audit.ts";

describe("member events for the activity register", () => {
  it("reads an invitation, a role change and a removal from what the endpoint answered", () => {
    expect(
      memberEvent("/organization/invite-member", { organizationId: "o1", email: "sara@x.it", role: "sales" }),
    ).toEqual({
      action: "member.invited",
      organizationId: "o1",
      details: { name: "sara@x.it", role: "sales" },
    });
    expect(
      memberEvent("/organization/update-member-role", { organizationId: "o1", userId: "u2", role: "admin" }),
    ).toEqual({
      action: "member.role",
      organizationId: "o1",
      userId: "u2",
      details: { role: "admin" },
    });
    expect(
      memberEvent("/organization/remove-member", { member: { organizationId: "o1", userId: "u2", role: "sales" } }),
    ).toMatchObject({ action: "member.removed", userId: "u2" });
  });

  it("writes nothing for other endpoints or a failed call", () => {
    expect(memberEvent("/organization/set-active", { organizationId: "o1" })).toBeNull();
    expect(memberEvent("/organization/update-member-role", new Error("forbidden"))).toBeNull();
    expect(memberEvent("/organization/remove-member", null)).toBeNull();
  });

  it("keeps half of the address and names the device", () => {
    expect(maskIp("93.41.12.7")).toBe("93.41.x.x");
    expect(maskIp("::ffff:93.41.12.7")).toBe("93.41.x.x");
    expect(maskIp("2001:db8:1:2::5")).toBe("2001:db8:…");
    expect(sessionSource({ ipAddress: "10.1.2.3", userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)" })).toEqual(
      {
        device: "Mac",
        ip: "10.1.x.x",
      },
    );
    expect(sessionSource({})).toEqual({});
  });
});

describe("agent authorizations for the activity register (B15)", () => {
  const body = { oauth_query: "response_type=code&client_id=c1&scope=configure+offline_access&state=s1" };
  it("reads the agent and its scopes when the consent sends it back with a code", () => {
    expect(
      agentEvent("/oauth2/consent", { redirect: true, url: "http://127.0.0.1:5/cb?code=abc&state=s1" }, body),
    ).toEqual({ clientId: "c1", scopes: ["configure", "offline_access"] });
  });
  it("writes nothing when the person cancels, the call fails or the endpoint is another", () => {
    expect(
      agentEvent("/oauth2/consent", { redirect: true, url: "http://127.0.0.1:5/cb?error=access_denied" }, body),
    ).toBeNull();
    expect(agentEvent("/oauth2/consent", new Error("bad"), body)).toBeNull();
    expect(agentEvent("/organization/set-active", { url: "http://x/?code=1" }, body)).toBeNull();
    expect(agentEvent("/oauth2/consent", { url: "http://x/?code=1" }, {})).toBeNull();
  });
});
