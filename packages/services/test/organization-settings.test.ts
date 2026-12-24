import { schema, withTenant } from "@cpq-platform/db";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import {
  findOrganization,
  type OrganizationInput,
  organizationSettingsService as service,
  slugFree,
} from "../src/organization-settings.ts";
import { priceListService } from "../src/price-lists.ts";
import { code, ctx, owner, sales, setup } from "./harness.ts";

const input = (o: Partial<OrganizationInput> & { slug: string }): OrganizationInput => ({
  name: "Aurora Tende e Pergole S.r.l.",
  vatNumber: "IT01234567897",
  locale: "it",
  currency: "EUR",
  vatBasisPoints: 2200,
  ...o,
});

async function tenants() {
  const db = await setup();
  await db.insert(schema.organization).values([
    { id: "org-a", name: "Aurora", slug: "aurora", createdAt: new Date() },
    { id: "org-b", name: "Valbrina", slug: "valbrina", createdAt: new Date() },
  ]);
  return db;
}

describe("the organization's data (C9)", () => {
  it("saves for owners and admins, keeps what onboarding wrote, records which fields changed", async () => {
    const db = await tenants();
    await db
      .update(schema.organization)
      .set({ metadata: JSON.stringify({ country: "CH", currency: "CHF" }) })
      .where(eq(schema.organization.id, "org-a"));
    const before = await service.read(db, owner);
    expect(before).toMatchObject({ currency: "CHF", vatBasisPoints: 2200, locale: null, vatNumber: null });
    expect(await code(service.read(db, sales))).toBe("forbidden");
    expect(await code(service.update(db, sales, input(before)))).toBe("forbidden");
    await service.update(db, owner, input({ slug: before.slug, vatBasisPoints: 1000 }));
    expect(await service.read(db, owner)).toEqual({ ...input({ slug: before.slug }), vatBasisPoints: 1000 });
    const [row] = await db.select().from(schema.organization).where(eq(schema.organization.id, "org-a"));
    expect(JSON.parse(row?.metadata ?? "{}")).toMatchObject({ country: "CH" });
    const log = await withTenant(db, { organizationId: "org-a" }, (tx) => tx.select().from(schema.auditLog));
    expect(log.map((e) => [e.action, e.details])).toEqual([
      ["organization.updated", { fields: ["name", "vatNumber", "locale", "currency", "vatBasisPoints"] }],
    ]);
    // A new price list starts from its VAT rate.
    const made = await priceListService.create(db, owner, { name: "Rivenditori" });
    expect((await priceListService.get(db, owner, made.id, "2026-12-24")).vatBasisPoints).toBe(1000);
  });

  it("refuses values that are not valid, and says which", async () => {
    const db = await tenants();
    const { slug } = await service.read(db, owner);
    const field = (o: Partial<OrganizationInput>) =>
      service.update(db, owner, input({ slug, ...o })).catch((e) => e.details?.field);
    expect(await field({ name: " " })).toBe("name");
    expect(await field({ vatNumber: "123" })).toBe("vatNumber");
    expect(await field({ slug: "Con spazi" })).toBe("slug");
    expect(await field({ currency: "USD" as never })).toBe("currency");
    expect(await field({ vatBasisPoints: 2100 })).toBe("vatBasisPoints");
  });

  it("an address it had keeps leading to it, nobody else takes it, and it can go back to it", async () => {
    const db = await tenants();
    const other = ctx("u-other", "owner", "org-b");
    const { slug } = await service.read(db, owner);
    await service.update(db, owner, input({ slug: "aurora-nuova" }));
    expect((await findOrganization(db, slug))?.id).toBe("org-a");
    expect((await findOrganization(db, "aurora-nuova"))?.id).toBe("org-a");
    expect(await findOrganization(db, "nessuno")).toBeNull();
    expect(await slugFree(db, slug)).toBe(false);
    expect(await code(service.update(db, other, input({ slug })))).toBe("conflict");
    expect(await code(service.update(db, other, input({ slug: "aurora-nuova" })))).toBe("conflict");
    await service.update(db, owner, input({ slug }));
    expect((await findOrganization(db, "aurora-nuova"))?.id).toBe("org-a");
    expect(await slugFree(db, slug)).toBe(false);
  });
});
