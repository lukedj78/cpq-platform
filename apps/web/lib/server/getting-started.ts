import "server-only";
import { can, organizationPackService, type ServiceContext, widgetService } from "@cpq-platform/services";
import type { getDb } from "@/lib/server/db";

export type StartStep = "organization" | "pack" | "product" | "publish" | "quote" | "widget" | "team";
export interface StepState {
  key: StartStep;
  done: boolean;
  href: string;
  /** The Industry Pack in use, once there is one. */
  name?: string;
}

/** After its first month an organization has found its way: whatever it left undone, it does without. */
const NEW_FOR = 30 * 86_400_000;

/**
 * Board B13: the seven steps of a new organization, each read from what it already has, never ticked by hand. Null
 * when there is nothing left to show: all done, past the first month, or a person who can't do these things.
 */
export async function gettingStarted(
  db: ReturnType<typeof getDb>,
  ctx: ServiceContext,
  has: { createdAt: Date; people: number; products: number; published: boolean; toPublish: string; quotes: number },
): Promise<StepState[] | null> {
  if (!can(ctx, "organization:update") || Date.now() - new Date(has.createdAt).getTime() > NEW_FOR) return null;
  const [packs, widget] = await Promise.all([
    organizationPackService.list(db, ctx),
    widgetService.getSettings(db, ctx),
  ]);
  const pack = packs.find((p) => p.installed);
  const steps: StepState[] = [
    { key: "organization", done: true, href: "/app/settings" },
    { key: "pack", done: pack !== undefined, href: "/app/settings/packs", ...(pack ? { name: pack.name } : {}) },
    { key: "product", done: has.products > 0, href: "/app/products" },
    { key: "publish", done: has.published, href: has.toPublish },
    { key: "quote", done: has.quotes > 0, href: "/app/configure" },
    { key: "widget", done: widget.enabled, href: "/app/settings/widget" },
    { key: "team", done: has.people > 1, href: "/app/settings/members" },
  ];
  return steps.every((s) => s.done) ? null : steps;
}
