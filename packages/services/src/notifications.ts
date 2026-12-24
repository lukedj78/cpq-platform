/**
 * What a person is told in the app (F2.6, boards C21 and C22): one row a person, written by the change that calls for
 * it, inside its own tenant transaction. The words are the page's, in the reader's language: a row keeps only the
 * names and ids they need. Each person chooses, for each event, whether it reaches them in the app and by email.
 */
import { type Db, schema, type Tx, withTenant } from "@cpq-platform/db";
import { and, count, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { can, type Permission, type Role, type ServiceContext, ServiceError } from "./context.ts";

const { member, notificationPreferences, notifications, user } = schema;

/** What an event says about itself. Names as they were then: a later rename does not rewrite the past. */
export interface NotificationDetails {
  /** Someone asked for a draft's review: whoever may approve it. */
  review_requested: { productId: string; product: string; draft: number; version: number };
  /** A visitor of the organization's site asked for a quote: whoever makes quotes. */
  site_request: { requestId: string; name: string; product: string };
  /** eve finished a piece of work it was given: whoever gave it. */
  eve_done: {
    runId: string;
    work: "conversation" | "documents" | "interview" | "tests";
    subject: string;
    productId?: string;
    product?: string;
    proposals: number;
  };
  /** eve's work waits for a yes, a no or an answer: whoever gave it. */
  proposal_pending: { runId: string; subject: string; productId?: string; product?: string };
  /** An endpoint did not take an event after every retry: whoever manages webhooks. */
  webhook_failing: { endpointId: string; host: string };
  /** A colleague asks for a role that opens a page (board Z3): the owners. */
  access_requested: { memberId: string; name: string; role: Role; needed: Role };
}
export type NotificationKind = keyof NotificationDetails;

/** Board C22's rows: the events a person chooses for, and where each reaches them until they do. */
export const NOTIFICATION_DEFAULTS = {
  review_requested: { inApp: true, email: true },
  site_request: { inApp: true, email: true },
  eve_done: { inApp: true, email: true },
  proposal_pending: { inApp: true, email: false },
  webhook_failing: { inApp: true, email: true },
} as const satisfies Partial<Record<NotificationKind, { inApp: boolean; email: boolean }>>;
/** The events an email exists for: the others keep their switch off until theirs is there. */
const EMAILED: readonly string[] = [
  "review_requested",
  "site_request",
  "eve_done",
  "webhook_failing",
] satisfies (keyof typeof NOTIFICATION_DEFAULTS)[];
export type ChosenKind = keyof typeof NOTIFICATION_DEFAULTS;
const isChosen = (kind: string): kind is ChosenKind => kind in NOTIFICATION_DEFAULTS;

/** The events that wait for someone to do something: "Da fare", until it is done. */
const TO_DO: readonly NotificationKind[] = ["review_requested", "site_request", "proposal_pending", "access_requested"];

export type NotificationView = {
  [K in NotificationKind]: {
    id: string;
    kind: K;
    details: NotificationDetails[K];
    at: Date;
    read: boolean;
    /** Waits for someone; false once done, or when there is nothing to do about it. */
    toDo: boolean;
  };
}[NotificationKind];

export interface Recipient {
  userId: string;
  email: string;
  name: string;
}

/** The members a notice may go to, with what each chose for this kind of event. */
async function people(tx: Tx, organizationId: string, kind: NotificationKind) {
  const rows = await tx
    .select({
      userId: member.userId,
      role: member.role,
      email: user.email,
      name: user.name,
      inApp: notificationPreferences.inApp,
      byEmail: notificationPreferences.email,
    })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .leftJoin(
      notificationPreferences,
      and(eq(notificationPreferences.userId, member.userId), eq(notificationPreferences.kind, kind)),
    )
    .where(and(eq(member.organizationId, organizationId), sql`coalesce(${user.banned}, false) = false`));
  const fallback = isChosen(kind) ? NOTIFICATION_DEFAULTS[kind] : { inApp: true, email: false };
  return rows.map((r) => ({
    userId: r.userId,
    email: r.email,
    name: r.name,
    roles: r.role.split(",").map((x) => x.trim() as Role),
    inApp: r.inApp ?? fallback.inApp,
    byEmail: r.byEmail ?? fallback.email,
  }));
}

/** The people an event's email goes to: those who may act on it and did not turn it off (board C22). */
export async function emailRecipients(
  tx: Tx,
  organizationId: string,
  kind: ChosenKind,
  to: (roles: Role[]) => boolean = () => true,
): Promise<Recipient[]> {
  return (await people(tx, organizationId, kind))
    .filter((p) => p.byEmail && to(p.roles))
    .map(({ userId, email, name }) => ({ userId, email, name }));
}

export const mayAll = (permission: Permission) => (roles: Role[]) =>
  roles.some((role) => can({ role, readOnly: false }, permission));

/**
 * Tells everyone `to` picks, except whoever did it. The same event (`once`) is told once a person. Called inside the
 * change's transaction, so a change that rolls back tells nobody.
 */
export async function notify<K extends NotificationKind>(
  tx: Tx,
  organizationId: string,
  n: {
    kind: K;
    details: NotificationDetails[K];
    once: string;
    to: ((roles: Role[]) => boolean) | { userId: string };
    except?: string;
  },
) {
  const { to } = n;
  const targets = (await people(tx, organizationId, n.kind)).filter(
    (p) => p.inApp && p.userId !== n.except && (typeof to === "function" ? to(p.roles) : p.userId === to.userId),
  );
  if (!targets.length) return;
  await tx
    .insert(notifications)
    .values(
      targets.map((p) => ({
        organizationId,
        userId: p.userId,
        kind: n.kind,
        details: n.details as Record<string, unknown>,
        dedupeKey: `${n.kind}:${n.once}`,
      })),
    )
    .onConflictDoNothing();
}

/** Done by someone: it leaves everybody's "Da fare". `about` picks the rows by one of their details. */
export async function settleNotifications<K extends NotificationKind>(
  tx: Tx,
  kind: K,
  about: Extract<keyof NotificationDetails[K], string>,
  id: string,
) {
  await tx
    .update(notifications)
    .set({ doneAt: new Date() })
    .where(
      and(
        eq(notifications.kind, kind),
        isNull(notifications.doneAt),
        sql`${notifications.details} ->> ${about} = ${id}`,
      ),
    );
}

const tenant = <T>(db: Db, ctx: ServiceContext, fn: (tx: Tx) => Promise<T>) =>
  withTenant(db, { organizationId: ctx.organizationId }, fn);

/** An operator in someone's account reads their notices and leaves them as they are (board P19). */
function assertOwn(ctx: ServiceContext) {
  if (ctx.readOnly) throw new ServiceError("forbidden", "read-only support access");
}

export const notificationService = {
  /** The person's latest notices, and how many wait for them and are unread among all. */
  async list(db: Db, ctx: ServiceContext, limit = 30) {
    return tenant(db, ctx, async (tx) => {
      const mine = eq(notifications.userId, ctx.userId);
      const waiting = and(mine, inArray(notifications.kind, [...TO_DO]), isNull(notifications.doneAt));
      const order = [desc(notifications.createdAt), desc(notifications.id)] as const;
      const [latest, toDo, [unread]] = await Promise.all([
        tx
          .select()
          .from(notifications)
          .where(mine)
          .orderBy(...order)
          .limit(limit),
        tx
          .select()
          .from(notifications)
          .where(waiting)
          .orderBy(...order)
          .limit(limit),
        tx
          .select({ n: count() })
          .from(notifications)
          .where(and(mine, isNull(notifications.readAt))),
      ]);
      const view = (r: typeof notifications.$inferSelect) =>
        ({
          id: r.id,
          kind: r.kind,
          details: r.details,
          at: r.createdAt,
          read: r.readAt !== null,
          toDo: r.doneAt === null && (TO_DO as readonly string[]).includes(r.kind),
        }) as NotificationView;
      return { latest: latest.map(view), toDo: toDo.map(view), unread: unread?.n ?? 0 };
    });
  },

  /** How many the person has not read: the bell's words, the phone's menu. */
  async unread(db: Db, ctx: ServiceContext): Promise<number> {
    const [row] = await tenant(db, ctx, (tx) =>
      tx
        .select({ n: count() })
        .from(notifications)
        .where(and(eq(notifications.userId, ctx.userId), isNull(notifications.readAt))),
    );
    return row?.n ?? 0;
  },

  async markRead(db: Db, ctx: ServiceContext, id?: string) {
    assertOwn(ctx);
    await tenant(db, ctx, (tx) =>
      tx
        .update(notifications)
        .set({ readAt: new Date() })
        .where(
          and(
            eq(notifications.userId, ctx.userId),
            isNull(notifications.readAt),
            id ? eq(notifications.id, id) : undefined,
          ),
        ),
    );
  },

  /** Board C22: where each event reaches the person. */
  async preferences(db: Db, ctx: ServiceContext) {
    const rows = await tenant(db, ctx, (tx) =>
      tx.select().from(notificationPreferences).where(eq(notificationPreferences.userId, ctx.userId)),
    );
    return (Object.keys(NOTIFICATION_DEFAULTS) as ChosenKind[]).map((kind) => {
      const row = rows.find((r) => r.kind === kind);
      const { inApp, email } = row ?? NOTIFICATION_DEFAULTS[kind];
      return { kind, inApp, email, emailed: EMAILED.includes(kind) };
    });
  },

  async setPreference(db: Db, ctx: ServiceContext, p: { kind: string; inApp: boolean; email: boolean }) {
    assertOwn(ctx);
    if (!isChosen(p.kind)) throw new ServiceError("invalid", `unknown event ${p.kind}`);
    const { kind, inApp, email } = p;
    await tenant(db, ctx, (tx) =>
      tx
        .insert(notificationPreferences)
        .values({ organizationId: ctx.organizationId, userId: ctx.userId, kind, inApp, email })
        .onConflictDoUpdate({
          target: [
            notificationPreferences.organizationId,
            notificationPreferences.userId,
            notificationPreferences.kind,
          ],
          set: { inApp, email, updatedAt: new Date() },
        }),
    );
  },

  /** Board Z3, "Chiedi accesso": the owners are told who asks for which role. Once a day for the same role. */
  async requestAccess(db: Db, ctx: ServiceContext, needed: Role, now = new Date()) {
    assertOwn(ctx);
    await tenant(db, ctx, async (tx) => {
      const [me] = await tx
        .select({ memberId: member.id, name: user.name, email: user.email })
        .from(member)
        .innerJoin(user, eq(user.id, member.userId))
        .where(and(eq(member.organizationId, ctx.organizationId), eq(member.userId, ctx.userId)));
      if (!me) throw new ServiceError("not_found", "member not found");
      await notify(tx, ctx.organizationId, {
        kind: "access_requested",
        details: { memberId: me.memberId, name: me.name || me.email, role: ctx.role, needed },
        once: `${ctx.userId}:${needed}:${now.toISOString().slice(0, 10)}`,
        to: (roles) => roles.includes("owner"),
        except: ctx.userId,
      });
    });
  },
};
