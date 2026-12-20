/**
 * The organization the wireframes draw (Aurora Tende e Pergole), seeded through the services so a
 * screen can be rendered with the same data as its board and compared with it (board_check.py).
 * Only the clock is forced: versions and dates are written as the boards date them.
 */
import { createDb, type Db, schema, withTenant } from "@cpq-platform/db";
import { modelService, type ServiceContext } from "@cpq-platform/services";
import { eq } from "drizzle-orm";

const HOUR = 3_600_000;

interface BoardProduct {
  key: string;
  name: string;
  published: number;
  draft: { number: number; changes: number; status?: "in_review"; byEve?: boolean };
  tests: { passing: number; failing: number };
  hoursAgo: number;
}

/** Wireframe D1's four rows. */
export const catalog: BoardProduct[] = [
  {
    key: "pb_300",
    name: "Pergola bioclimatica PB-300",
    published: 4,
    draft: { number: 14, changes: 3 },
    tests: { passing: 42, failing: 0 },
    hoursAgo: 2,
  },
  {
    key: "tb_120",
    name: "Tenda a bracci TB-120",
    published: 7,
    draft: { number: 11, changes: 0 },
    tests: { passing: 31, failing: 0 },
    hoursAgo: 26,
  },
  {
    key: "tc_80",
    name: "Tenda a caduta TC-80",
    published: 2,
    draft: { number: 9, changes: 2, status: "in_review" },
    tests: { passing: 18, failing: 1 },
    hoursAgo: 72,
  },
  {
    key: "pa_200",
    name: "Pergola addossata PA-200",
    published: 0,
    draft: { number: 3, changes: 1, byEve: true },
    tests: { passing: 0, failing: 0 },
    hoursAgo: 120,
  },
];

export function boardDb(): Db {
  return createDb(process.env.DATABASE_URL);
}

/** The owner's context in the organization their email belongs to. */
export async function ownerContext(db: Db, email: string): Promise<ServiceContext> {
  const user = await db.query.user.findFirst({ where: (u, { eq }) => eq(u.email, email) });
  if (!user) throw new Error(`no user ${email}`);
  const member = await db.query.member.findFirst({ where: (m, { eq }) => eq(m.userId, user.id) });
  if (!member) throw new Error(`${email} has no organization`);
  return { organizationId: member.organizationId, userId: user.id, role: "owner", channel: "ui" };
}

/** The boards' people: the owner is "Luca D." (LD) and the team has four members. */
export async function seedTeam(db: Db, ctx: ServiceContext) {
  await db.update(schema.user).set({ name: "Luca D." }).where(eq(schema.user.id, ctx.userId));
  const stamp = Date.now();
  const team = [
    ["Giulia Ferri", "admin"],
    ["Marco Bassi", "modeler"],
    ["Sara Conti", "sales"],
  ] as const;
  for (const [i, [name, role]] of team.entries()) {
    const id = `board-${stamp}-${i}`;
    await db.insert(schema.user).values({ id, name, email: `${id}@example.test`, emailVerified: true });
    await db
      .insert(schema.member)
      .values({ id, organizationId: ctx.organizationId, userId: id, role, createdAt: new Date() });
  }
}

export async function seedCatalog(db: Db, ctx: ServiceContext) {
  const now = Date.now();
  for (const p of catalog) {
    const at = new Date(now - p.hoursAgo * HOUR);
    const product = await modelService.createProduct(db, ctx, { key: p.key, name: p.name });
    for (let i = 0; i < p.tests.passing + p.tests.failing; i++) {
      await modelService.saveTestCase(db, ctx, product.id, {
        name: `Caso ${i + 1}`,
        selections: {},
        // No expectation passes on any model; a failing case expects a total the empty model can't give.
        expectation: i < p.tests.passing ? {} : { gross: "1" },
      });
    }
    await withTenant(db, { organizationId: ctx.organizationId }, async (tx) => {
      const [empty] = await tx.select().from(schema.modelDrafts).where(eqProduct(product.id));
      if (!empty) throw new Error("no draft");
      // One attribute, so the model compiles and its test cases run: the base every version shares.
      const document = structuredClone(empty.document) as { model: { attributes: unknown[] } };
      document.model.attributes = [{ id: "larghezza", type: "integer", min: 1000, max: 7000 }];
      const [draft] = await tx
        .update(schema.modelDrafts)
        .set({ document, baseDocument: document })
        .where(eqProduct(product.id))
        .returning();
      if (!draft) throw new Error("no draft");
      let base: string | null = null;
      for (let n = 1; n <= p.published; n++) {
        const [v] = await tx
          .insert(schema.modelVersions)
          .values({
            organizationId: ctx.organizationId,
            productId: product.id,
            number: n,
            document: draft.document,
            documentSha256: `${"0".repeat(63)}${n}`,
            approvedBy: ctx.userId,
            publishedBy: ctx.userId,
            publishedAt: new Date(at.getTime() - (p.published - n + 1) * 24 * HOUR),
          })
          .returning();
        base = v?.id ?? null;
      }
      await tx.update(schema.modelDrafts).set({ baseVersionId: base }).where(eqProduct(product.id));
    });
    const eve = { ...ctx, channel: p.draft.byEve ? ("eve" as const) : ctx.channel };
    for (let i = 0; i < p.draft.changes; i++) {
      await modelService.applyCommand(db, eve, product.id, { type: "product.rename", label: p.name });
    }
    await withTenant(db, { organizationId: ctx.organizationId }, (tx) =>
      tx
        .update(schema.modelDrafts)
        .set({
          number: p.draft.number,
          updatedAt: at,
          ...(p.draft.status ? { status: p.draft.status, reviewRequestedBy: ctx.userId } : {}),
        })
        .where(eqProduct(product.id)),
    );
    await withTenant(db, { organizationId: ctx.organizationId }, (tx) =>
      tx
        .update(schema.products)
        .set({ createdAt: new Date(at.getTime() - 30 * 24 * HOUR) })
        .where(eqId(product.id)),
    );
  }
}

const eqProduct = (id: string) => eq(schema.modelDrafts.productId, id);
const eqId = (id: string) => eq(schema.products.id, id);
