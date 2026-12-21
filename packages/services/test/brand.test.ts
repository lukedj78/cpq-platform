import { schema, withTenant } from "@cpq-platform/db";
import { describe, expect, it } from "vitest";
import { brandDefaults, brandService, contrast, parseBrand } from "../src/brand.ts";
import { code, ctx, owner, sales, setup } from "./harness.ts";

describe("the organization's brand (C38)", () => {
  it("measures contrast as WCAG does", () => {
    expect(contrast("#000000", "#ffffff")).toBe(21);
    expect(contrast("#2f6b4f", "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#9bc4ae", "#ffffff")).toBeLessThan(4.5);
  });

  it("refuses a primary colour white text can't be read on, and values outside the choices", () => {
    const err = (f: () => unknown) => {
      try {
        f();
      } catch (e) {
        return (e as { details?: unknown }).details;
      }
    };
    expect(err(() => parseBrand({ primary: "#9BC4AE" }))).toMatchObject({ field: "primary" });
    expect(err(() => parseBrand({ primary: "green" }))).toMatchObject({ field: "primary" });
    expect(err(() => parseBrand({ font: "comic-sans" }))).toMatchObject({ field: "font" });
    expect(err(() => parseBrand({ radius: 6 }))).toMatchObject({ field: "radius" });
    expect(parseBrand({ primary: "#2F6B4F", accent: "" })).toMatchObject({ primary: "#2f6b4f", accent: null });
  });

  it("saves per organization, for owners and admins only, and records the change", async () => {
    const db = await setup();
    expect(await brandService.read(db, owner)).toEqual(brandDefaults);
    expect(await code(brandService.read(db, sales))).toBe("forbidden");
    expect(await code(brandService.update(db, sales, { primary: "#2F6B4F" }))).toBe("forbidden");
    await brandService.update(db, owner, { primary: "#2F6B4F", accent: "#C98A2E", font: "inter", radius: 4 });
    expect(await brandService.of(db, "org-a")).toMatchObject({ primary: "#2f6b4f", font: "inter", radius: 4 });
    expect(await brandService.of(db, "org-b")).toEqual(brandDefaults);
    expect(await brandService.read(db, ctx("u-other", "owner", "org-b"))).toEqual(brandDefaults);
    const log = await withTenant(db, { organizationId: "org-a" }, (tx) => tx.select().from(schema.auditLog));
    expect(log.map((e) => e.action)).toEqual(["brand.changed"]);
  });

  it("keeps a logo's https address, refuses any other, and changes one logo without the rest", async () => {
    expect(() => parseBrand({ logoLight: "javascript:alert(1)" })).toThrow();
    expect(() => parseBrand({ icon: "http://example.test/a.png" })).toThrow();
    const db = await setup();
    await brandService.update(db, owner, { primary: "#2F6B4F" });
    expect(await code(brandService.setLogo(db, sales, "icon", "https://files.test/a.png"))).toBe("forbidden");
    await brandService.setLogo(db, owner, "logoDark", "https://files.test/brand/dark.png");
    expect(await brandService.of(db, "org-a")).toMatchObject({
      primary: "#2f6b4f",
      logoDark: "https://files.test/brand/dark.png",
      logoLight: null,
    });
    await brandService.setLogo(db, owner, "logoDark", null);
    expect((await brandService.of(db, "org-a")).logoDark).toBeNull();
  });
});
