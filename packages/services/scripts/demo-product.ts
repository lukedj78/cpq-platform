/**
 * What the demo seeds share: a made-up organization, and a pack's template as a published product of it. Both are
 * idempotent, and both go through the services, so a demo product has the history and the audit of any other.
 */
import { type Db, schema } from "@cpq-platform/db";
import { and, eq } from "drizzle-orm";
import {
  configuratorService,
  modelService,
  packCatalogue,
  packUpdateService,
  type ServiceContext,
} from "../src/index.ts";

export interface DemoOrganization {
  id: string;
  name: string;
  slug: string;
}

export interface DemoProduct {
  /** The template, as the catalogue names it: pack/product. */
  template: string;
  /** The configurator it goes in, when the organization has none of the pack's sector yet. */
  configurator: string;
  /** The product's name; the template's own label without one. */
  name?: string;
}

// Four eyes on publishing (ADR 0004): one seeds and asks for the review, the other approves.
const reviewer = "demo-seed-reviewer";

/** The organization, made when its slug is free, and who seeds it. */
export async function demoOrganization(db: Db, org: DemoOrganization): Promise<ServiceContext> {
  const [found] = await db.select().from(schema.organization).where(eq(schema.organization.slug, org.slug));
  if (found && found.id !== org.id) throw new Error(`"${org.slug}" is a real organization, not the demo's`);
  if (!found) await db.insert(schema.organization).values({ ...org, createdAt: new Date() });
  return { organizationId: org.id, userId: "demo-seed", role: "owner", channel: "ui" };
}

/** Makes a user who already signed up an owner of the demo organization. */
export async function demoOwner(db: Db, ctx: ServiceContext, email: string) {
  const [u] = await db.select().from(schema.user).where(eq(schema.user.email, email.toLowerCase()));
  if (!u) throw new Error("no user with that email: sign up in the app first");
  const { organizationId } = ctx;
  const [m] = await db
    .select()
    .from(schema.member)
    .where(and(eq(schema.member.organizationId, organizationId), eq(schema.member.userId, u.id)));
  if (!m)
    await db
      .insert(schema.member)
      .values({ id: crypto.randomUUID(), organizationId, userId: u.id, role: "owner", createdAt: new Date() });
}

/**
 * The template's product, published. A newer pack reaches it as any tenant's would: the update becomes the draft, the
 * seed asks for its review, the reviewer approves, the seed publishes. Nothing when there is none.
 */
export async function demoProduct(db: Db, ctx: ServiceContext, p: DemoProduct): Promise<{ id: string; key: string }> {
  const template = (await packCatalogue(db, ctx.organizationId)).find((x) => x.id === p.template);
  if (!template) throw new Error(`no template "${p.template}" in the catalogue`);
  const key = template.document.model.id;
  const find = async () => (await modelService.listProducts(db, ctx)).find((x) => x.key === key);
  let product = await find();
  if (!product) {
    const line =
      (await configuratorService.list(db, ctx)).find((c) => c.sector === template.packId) ??
      (await configuratorService.create(db, ctx, { name: p.configurator, sector: template.packId }));
    await modelService.createFromPack(db, ctx, { configuratorId: line.id, packId: template.id, name: p.name });
    product = await find();
  }
  if (!product) throw new Error(`product "${key}" not created`);
  const { id } = product;
  const published = await modelService.getLatestVersion(db, ctx, id).then(
    () => true,
    () => false,
  );
  if (!published) {
    const draft = await modelService.getDraft(db, ctx, id);
    if (draft.status === "editing") await modelService.requestReview(db, ctx, id);
    if (draft.status !== "approved") await modelService.approve(db, { ...ctx, userId: reviewer }, id);
    await modelService.publish(db, ctx, id);
  }
  const update = await packUpdateService.available(db, ctx, id);
  if (update && !update.blocked) {
    await packUpdateService.createDraft(db, ctx, id);
    await modelService.requestReview(db, ctx, id);
    await modelService.approve(db, { ...ctx, userId: reviewer }, id);
    await modelService.publish(db, ctx, id);
    console.log(`${key}: pack update ${update.packId} ${update.from} → ${update.to}`);
  } else if (update) console.log(`${key}: pack update blocked: ${update.blocked}`);
  return { id, key };
}
