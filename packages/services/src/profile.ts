/**
 * The signed-in person's own profile (board C10): who they are and how they get in. A person's data, not a tenant's:
 * read by the session's own user, whatever the organization and the role.
 */
import { type Db, schema } from "@cpq-platform/db";
import { and, asc, desc, eq, gt, isNull } from "drizzle-orm";
import type { ServiceContext } from "./context.ts";

const { passkey, session, user } = schema;

export interface Profile {
  name: string;
  email: string;
  /** The names their passkeys were given, oldest first; null for one that has none. */
  passkeys: { id: string; name: string | null; aaguid: string | null }[];
  /** The browsers they are signed in from, the latest first. An operator's support access is not one of theirs. */
  sessions: { id: string; userAgent: string | null }[];
}

export const profileService = {
  async read(db: Db, ctx: ServiceContext, now = new Date()): Promise<Profile> {
    const [[person], passkeys, sessions] = await Promise.all([
      db.select({ name: user.name, email: user.email }).from(user).where(eq(user.id, ctx.userId)),
      db
        .select({ id: passkey.id, name: passkey.name, aaguid: passkey.aaguid })
        .from(passkey)
        .where(eq(passkey.userId, ctx.userId))
        .orderBy(asc(passkey.createdAt), asc(passkey.id)),
      db
        .select({ id: session.id, userAgent: session.userAgent })
        .from(session)
        .where(and(eq(session.userId, ctx.userId), gt(session.expiresAt, now), isNull(session.impersonatedBy)))
        .orderBy(desc(session.createdAt), asc(session.id)),
    ]);
    return { name: person?.name ?? "", email: person?.email ?? "", passkeys, sessions };
  },
};
