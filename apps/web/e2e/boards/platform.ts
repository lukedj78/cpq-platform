/**
 * The platform the console's boards draw (P16): five tenants, nineteen people, two operators, one
 * person blocked, twenty-seven open sessions. Written straight into Better Auth's tables, which have
 * no row-level security; the run's own rows are removed first so the capture can run again.
 */
import { type Db, schema } from "@cpq-platform/db";
import { eq, inArray, like } from "drizzle-orm";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const PREFIX = "board-platform-";

/** Board P16's tenants. */
const domains: Record<string, string> = {
  aurora: "auroratende.it",
  ferri: "serramentiferri.it",
  "ferri-tende": "tendeferri.it",
  ricci: "arredoricci.it",
  bassi: "vetreriabassi.it",
};

const tenants = [
  ["aurora", "Aurora Tende e Pergole"],
  ["ferri", "Serramenti Ferri"],
  ["ferri-tende", "Tende Ferri"],
  ["ricci", "Arredo Ricci"],
  ["bassi", "Vetreria Bassi"],
] as const;
type Tenant = (typeof tenants)[number][0];

interface Person {
  name: string;
  email: string;
  tenants: Tenant[];
  passkeys: number;
  /** When they were last seen, before now. */
  seen: number;
  banned?: boolean;
  role?: string;
  /** Board P17's detail for the person it opens: when they joined, their role in the tenant, their devices. */
  detail?: {
    since: Date;
    tenantRole: string;
    passkeys: string[];
    sessions: { userAgent: string; ip: string; ago: number }[];
  };
}

const UA = {
  chromeMac:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  safariPhone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1",
  edgeWindows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
};

/** Marco Bianchi, whom boards P17 and P18 open. */
export const MARCO = "board-platform-0";

/** The table's rows from the top, then the people below the fold: nineteen with the signed-in operator. */
const people: Person[] = [
  {
    name: "Marco Bianchi",
    email: "marco@auroratende.it",
    tenants: ["aurora"],
    passkeys: 2,
    seen: 5 * MIN,
    detail: {
      since: new Date(2026, 8, 3, 10),
      tenantRole: "modeler",
      passkeys: ["MacBook", "iPhone"],
      sessions: [
        { userAgent: UA.chromeMac, ip: "203.0.113.24", ago: 5 * MIN },
        { userAgent: UA.safariPhone, ip: "198.51.100.7", ago: DAY },
        { userAgent: UA.edgeWindows, ip: "203.0.113.81", ago: 3 * DAY },
      ],
    },
  },
  { name: "Giulia Neri", email: "giulia@auroratende.it", tenants: ["aurora"], passkeys: 0, seen: 10 * MIN },
  {
    name: "Anna Ferri",
    email: "anna@serramentiferri.it",
    tenants: ["ferri", "ferri-tende"],
    passkeys: 1,
    seen: 2 * HOUR,
  },
  // The signed-in operator comes fourth: their own session is moved back to here.
  { name: "anna.ops", email: "anna.ops@[dominio]", tenants: [], passkeys: 1, seen: 1 * DAY, role: "support" },
  { name: "Paolo Ricci", email: "paolo@arredoricci.it", tenants: ["ricci"], passkeys: 0, seen: 6 * DAY, banned: true },
  { name: "Sara Bassi", email: "sara@vetreriabassi.it", tenants: ["bassi"], passkeys: 1, seen: 6 * DAY + HOUR },
  ...[
    "Luigi Rossi",
    "Elena Galli",
    "Franco Costa",
    "Marta Fontana",
    "Paolo Moretti",
    "Chiara Greco",
    "Ugo Lombardi",
    "Silvia Marino",
    "Andrea Rizzo",
    "Laura Gallo",
    "Matteo Conti",
    "Rita Bruno",
  ].map((name, i) => ({
    name,
    email: `${name.split(" ")[0]?.toLowerCase()}@${domains[tenants[i % 5]?.[0] as string]}`,
    tenants: [tenants[i % 5]?.[0] as Tenant],
    passkeys: 0,
    seen: 6 * DAY + (2 + i) * HOUR,
  })),
];

const sessionsOf = (p: Person, i: number) => (p.banned ? 0 : i === 1 ? 4 : i < 3 ? 3 : i < 6 ? 2 : 1);

/** Seeds the platform around the signed-in operator, who becomes "Luca D.", the platform owner. */
export async function seedPlatform(db: Db, operatorEmail: string) {
  await db.delete(schema.user).where(like(schema.user.id, `${PREFIX}%`));
  await db.delete(schema.organization).where(like(schema.organization.id, `${PREFIX}%`));
  // Every other user and tenant (earlier runs, other captures) would change the board's figures.
  const others = await db.select({ id: schema.user.id, email: schema.user.email }).from(schema.user);
  const stale = others.filter((u) => u.email !== operatorEmail).map((u) => u.id);
  if (stale.length) await db.delete(schema.user).where(inArray(schema.user.id, stale));
  await db.delete(schema.organization);

  const now = Date.now();
  const operator = await db.query.user.findFirst({ where: (u, { eq }) => eq(u.email, operatorEmail) });
  if (!operator) throw new Error(`no user ${operatorEmail}`);
  await db
    .update(schema.user)
    .set({ name: "Luca D.", email: "luca@[dominio]", role: "platform-owner" })
    .where(eq(schema.user.id, operator.id));
  await db
    .update(schema.session)
    .set({ updatedAt: new Date(now - 3 * HOUR) })
    .where(eq(schema.session.userId, operator.id));
  await passkeys(db, operator.id, 2, now);

  const tenantIds = new Map<Tenant, string>();
  for (const [i, [key, name]] of tenants.entries()) {
    const id = `${PREFIX}${key}`;
    tenantIds.set(key, id);
    await db.insert(schema.organization).values({ id, name, slug: id, createdAt: new Date(now - (90 - i) * DAY) });
  }

  // The operator's own session is the twenty-seventh.
  let sessions = 1;
  for (const [i, p] of people.entries()) {
    const id = `${PREFIX}${i}`;
    await db.insert(schema.user).values({
      id,
      name: p.name,
      email: p.email,
      emailVerified: true,
      role: p.role ?? "user",
      banned: p.banned ?? false,
      banReason: p.banned ? "Accessi sospetti" : null,
      ...(p.detail ? { createdAt: p.detail.since } : {}),
    });
    for (const [j, t] of p.tenants.entries()) {
      await db.insert(schema.member).values({
        id: `${id}-${j}`,
        organizationId: tenantIds.get(t) as string,
        userId: id,
        role: j === 0 ? (p.detail?.tenantRole ?? "admin") : "sales",
        createdAt: p.detail?.since ?? new Date(now - (60 - j) * DAY),
      });
    }
    await passkeys(db, id, p.passkeys, now, p.detail?.passkeys);
    if (p.detail) {
      sessions += p.detail.sessions.length;
      for (const [s, d] of p.detail.sessions.entries()) {
        const seen = new Date(now - d.ago);
        await db.insert(schema.session).values({
          id: `${id}-s${s}`,
          token: `${id}-s${s}-${now}`,
          userId: id,
          userAgent: d.userAgent,
          ipAddress: d.ip,
          createdAt: seen,
          updatedAt: seen,
          expiresAt: new Date(now + 7 * DAY),
        });
      }
      continue;
    }
    const open = Math.min(sessionsOf(p, i), 27 - sessions);
    sessions += open;
    // A blocked person keeps no open session; their last one has expired.
    for (let s = 0; s < Math.max(open, 1); s++) {
      const seen = new Date(now - p.seen - s * HOUR);
      await db.insert(schema.session).values({
        id: `${id}-s${s}`,
        token: `${id}-s${s}-${now}`,
        userId: id,
        createdAt: seen,
        updatedAt: seen,
        expiresAt: new Date(open ? now + 7 * DAY : now - DAY),
      });
    }
  }
}

async function passkeys(db: Db, userId: string, n: number, now: number, names?: string[]) {
  for (let k = 0; k < n; k++) {
    await db.insert(schema.passkey).values({
      id: `${userId}-pk${k}`,
      name: names?.[k] ?? `Passkey ${k + 1}`,
      publicKey: "board",
      userId,
      credentialID: `${userId}-pk${k}`,
      counter: 0,
      deviceType: "multiDevice",
      backedUp: true,
      createdAt: new Date(now - 30 * DAY),
    });
  }
}
