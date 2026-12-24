// Board C9: an organization's old addresses stay its own, and its data change only in the app's settings.
import { schema } from "@cpq-platform/db";
import { expect, it } from "vitest";
import { code, signedIn } from "./signed-in.ts";

it("refuses an address another organization had, and changes to its data outside the settings", async () => {
  const { db, auth, headers } = await signedIn();
  await db.insert(schema.organization).values({ id: "b", name: "B", slug: "b-nuovo", createdAt: new Date() });
  await db.insert(schema.organizationSlugs).values({ slug: "b-vecchio", organizationId: "b", changedBy: "u" });

  const create = (slug: string) => auth.api.createOrganization({ body: { name: "A", slug }, headers });
  expect(await code(create("b-vecchio"))).toBe("ORGANIZATION_ALREADY_EXISTS");
  expect(await code(create("b-nuovo"))).toMatch(/^ORGANIZATION_.*ALREADY/);
  const a = await create("a");
  expect(
    await code(
      auth.api.updateOrganization({ body: { organizationId: a?.id ?? "", data: { slug: "b-vecchio" } }, headers }),
    ),
  ).toBe("USE_SETTINGS");
});
