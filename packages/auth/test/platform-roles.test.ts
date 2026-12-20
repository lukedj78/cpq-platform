// Platform roles (board P20): the matrix the console shows is the one the server enforces.
import { describe, expect, it } from "vitest";
import { operatorRoles, platformCan } from "../src/permissions.ts";
import { platformOwnerEmails } from "../src/server.ts";

describe("platform roles", () => {
  it("gives the default role nothing", () => {
    expect(platformCan("user", { tenant: ["read"] })).toBe(false);
    expect(platformCan(null, { user: ["list"] })).toBe(false);
    expect(operatorRoles).not.toContain("user");
  });

  it("lets only the platform owner manage operators and roles", () => {
    expect(platformCan("platform-owner", { operator: ["manage"], user: ["set-role"] })).toBe(true);
    expect(platformCan("platform-admin", { operator: ["manage"] })).toBe(false);
    expect(platformCan("platform-admin", { user: ["set-role"] })).toBe(false);
  });

  it("lets support see tenants, block users and sign in as them, but not change settings", () => {
    expect(platformCan("support", { tenant: ["read"], user: ["ban", "impersonate"], session: ["revoke"] })).toBe(true);
    expect(platformCan("support", { settings: ["update"] })).toBe(false);
    expect(platformCan("support", { capability: ["update"] })).toBe(false);
  });

  it("keeps the viewer read-only", () => {
    expect(platformCan("platform-viewer", { tenant: ["read"], platformAudit: ["read"] })).toBe(true);
    expect(platformCan("platform-viewer", { user: ["ban"] })).toBe(false);
  });

  it("never lets anyone but the owner impersonate another operator", () => {
    for (const r of ["platform-admin", "support", "platform-viewer"]) {
      expect(platformCan(r, { user: ["impersonate-admins"] })).toBe(false);
    }
    expect(platformCan("platform-owner", { user: ["impersonate-admins"] })).toBe(true);
  });

  it("reads a comma-separated role and ignores unknown ones", () => {
    expect(platformCan("ghost,support", { tenant: ["read"] })).toBe(true);
    expect(platformCan("ghost", { tenant: ["read"] })).toBe(false);
  });
});

describe("platform owner emails", () => {
  it("are trimmed, lower-cased and empty-safe", () => {
    expect([...platformOwnerEmails({ PLATFORM_OWNER_EMAILS: " A@x.it, b@y.it ,," })]).toEqual(["a@x.it", "b@y.it"]);
    expect(platformOwnerEmails({}).size).toBe(0);
  });
});
