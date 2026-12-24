/** Board P12: the emails the platform sent, for the operators. Who and which, never what they say. */
import { type Db, schema } from "@cpq-platform/db";
import { and, desc, eq, gt, inArray, isNotNull, isNull, lt, or } from "drizzle-orm";
import { assertPlatform, type PlatformContext } from "./platform.ts";

const { emailLog } = schema;

/** How it went: `sent` left for the provider, `failed` never did; the rest is what the provider heard back. */
export const emailStatuses = ["sent", "delivered", "opened", "delayed", "bounced", "failed"] as const;
export type EmailStatus = (typeof emailStatuses)[number];

const fromEvent: Record<string, EmailStatus> = {
  delivered: "delivered",
  opened: "opened",
  clicked: "opened",
  delivery_delayed: "delayed",
  bounced: "bounced",
  complained: "bounced",
  suppressed: "bounced",
  failed: "failed",
  canceled: "failed",
};

export interface EmailLogRow {
  id: string;
  at: Date;
  template: string;
  recipient: string;
  redirected: boolean;
  status: EmailStatus;
}

export const emailLogService = {
  /** One email that left, or that the provider refused. */
  async record(
    db: Db,
    email: {
      template: string;
      recipient: string;
      redirected: boolean;
      providerId: string | null;
      error: string | null;
    },
    now = new Date(),
  ): Promise<void> {
    await db.insert(emailLog).values({ ...email, status: email.error ? "failed" : "sent", at: now });
  },

  /** Newest first. */
  async list(db: Db, ctx: PlatformContext, limit = 100): Promise<EmailLogRow[]> {
    assertPlatform(ctx, { platformAudit: ["read"] });
    const rows = await db.select().from(emailLog).orderBy(desc(emailLog.at)).limit(limit);
    return rows.map((r) => ({
      id: r.id,
      at: r.at,
      template: r.template,
      recipient: r.recipient,
      redirected: r.redirected,
      status: r.status as EmailStatus,
    }));
  },

  /**
   * Asks the provider about the latest emails whose end is not known yet: a few at a time, each at most once a minute,
   * and none older than three days, when nothing more is to be heard.
   */
  async refresh(
    db: Db,
    ctx: PlatformContext,
    ask: (providerId: string) => Promise<string | null>,
    now = new Date(),
  ): Promise<void> {
    assertPlatform(ctx, { platformAudit: ["read"] });
    const open = await db
      .select({ id: emailLog.id, providerId: emailLog.providerId, status: emailLog.status })
      .from(emailLog)
      .where(
        and(
          isNotNull(emailLog.providerId),
          inArray(emailLog.status, ["sent", "delayed", "delivered"]),
          gt(emailLog.at, new Date(now.getTime() - 3 * 86_400_000)),
          or(isNull(emailLog.checkedAt), lt(emailLog.checkedAt, new Date(now.getTime() - 60_000))),
        ),
      )
      .orderBy(desc(emailLog.at))
      .limit(5);
    await Promise.all(
      open.map(async (e) => {
        const event = e.providerId ? await ask(e.providerId) : null;
        const status = (event && fromEvent[event]) || e.status;
        await db.update(emailLog).set({ status, checkedAt: now }).where(eq(emailLog.id, e.id));
      }),
    );
  },
};
