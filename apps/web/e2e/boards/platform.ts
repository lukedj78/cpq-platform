/**
 * The platform the console's boards draw (P16): five tenants, nineteen people, two operators, one
 * person blocked, twenty-seven open sessions. Written straight into Better Auth's tables, which have
 * no row-level security; the run's own rows are removed first so the capture can run again.
 */
import { type Db, schema } from "@cpq-platform/db";
import { PACK_CHECKS, type PackFinding, type PackReport } from "@cpq-platform/engine";
import {
  configuratorService,
  filesDigest,
  modelService,
  platformPackService,
  ServiceError,
} from "@cpq-platform/services";
import { and, eq, inArray, like } from "drizzle-orm";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
export const PREFIX = "board-platform-";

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

/**
 * Board P6's packs: the two built-in ones, used by four tenants (Serramenti by three, Tende e
 * pergole by one), and Biciclette v1, an uploaded draft whose report holds three errors and two
 * warnings. The report is written as the validator stores it; P28 reads the same row.
 */
export async function seedPacks(db: Db, operatorEmail: string) {
  const operator = await db.query.user.findFirst({ where: (u, { eq }) => eq(u.email, operatorEmail) });
  if (!operator) throw new Error(`no user ${operatorEmail}`);
  await db.delete(schema.industryPackVersions).where(eq(schema.industryPackVersions.status, "draft"));
  await db.delete(schema.industryPacks).where(eq(schema.industryPacks.id, "biciclette"));

  const uses: [Tenant, string, string, string][] = [
    ["ferri", "serramenti", "Serramenti", "serramenti/finestra"],
    ["ricci", "serramenti", "Serramenti", "serramenti/finestra"],
    ["bassi", "serramenti", "Serramenti", "serramenti/finestra"],
    ["aurora", "tende-pergole", "Tende e pergole", "tende-pergole/tenda_pergola"],
  ];
  for (const [tenant, sector, name, packId] of uses) {
    const ctx = { organizationId: `${PREFIX}${tenant}`, userId: operator.id, role: "owner", channel: "ui" } as const;
    // A product lives in a configurator of its sector; an earlier run's stays with the tenant's id.
    const line =
      (await configuratorService.list(db, ctx)).find((c) => c.name === name) ??
      (await configuratorService.create(db, ctx, { name, sector }));
    await modelService.createFromPack(db, ctx, { configuratorId: line.id, packId }).catch((e) => {
      if (!(e instanceof ServiceError && e.code === "conflict")) throw e;
    });
  }

  // Each finding as the validator writes it (code, params); P28 words them.
  const findings: PackFinding[] = [
    {
      level: "error",
      group: "coherence",
      check: "model.references",
      code: "unknown_reference",
      file: "ebike.model.json",
      path: "rules[3].when",
      message: 'unknown option "750wh" of attribute "batteria" (options: 400wh, 500wh, 625wh)',
      params: { where: "rule R-04" },
    },
    {
      level: "error",
      group: "coherence",
      check: "prices.references",
      code: "price_expression",
      file: "ebike.prices.json",
      path: "lists[0].items[7]",
      message: 'unknown attribute "telaio_taglia"',
      params: { list: "ebike_2027", rule: "r8", reason: 'unknown attribute "telaio_taglia"' },
    },
    {
      level: "warning",
      group: "coherence",
      check: "prices.validity",
      code: "no_list_today",
      file: "bici_citta.prices.json",
      path: "lists[0]",
      message: "no public price list is valid on 2026-12-20",
      params: { date: "2026-12-20" },
    },
    {
      level: "error",
      group: "engine",
      check: "walks.no_dead_end",
      code: "dead_end",
      file: "ebike.model.json",
      path: "constraints[5]",
      message: "41 of 500 walks end in a dead end",
      params: { count: 41, walks: 500, example: "telaio = cargo, motore = centrale" },
    },
    {
      level: "warning",
      group: "engine",
      check: "model.reachable",
      code: "unreachable_rule",
      file: "bici_citta.model.json",
      path: "rules[6]",
      message: "rule R-07 can never fire",
      params: { where: "R-07" },
    },
  ];

  const failed = new Set(findings.filter((x) => x.level === "error").map((x) => x.check));
  const warned = new Set(findings.filter((x) => x.level === "warning").map((x) => x.check));
  const report: PackReport = {
    ok: false,
    pack: { id: "biciclette", name: "Biciclette", sector: "biciclette", version: 1 },
    products: [
      {
        id: "bici_citta",
        label: "Bici da città",
        attributes: 12,
        formulas: 3,
        constraints: 8,
        rules: 7,
        modules: 0,
        priceLists: 1,
      },
      {
        id: "ebike",
        label: "e-bike",
        attributes: 14,
        formulas: 4,
        constraints: 9,
        rules: 5,
        modules: 0,
        priceLists: 1,
      },
    ],
    checks: PACK_CHECKS.map(([group, id]) => ({
      id,
      group,
      status: failed.has(id) ? "failed" : warned.has(id) ? "warning" : "passed",
    })),
    findings,
    walks: [
      { product: "bici_citta", walks: 500, deadEnds: 0, incomplete: 0, priced: 500 },
      { product: "ebike", walks: 500, deadEnds: 41, incomplete: 41, priced: 459 },
    ],
    fingerprint: "board",
  };
  await db
    .insert(schema.industryPacks)
    .values({ id: "biciclette", name: "Biciclette", sector: "biciclette", createdBy: operator.id });
  const files = {
    "pack.json": JSON.stringify({ id: "biciclette", name: "Biciclette", sector: "biciclette", version: 1 }),
  };
  await db.insert(schema.industryPackVersions).values({
    packId: "biciclette",
    version: 1,
    files,
    filesSha256: filesDigest(files),
    report,
    products: [],
    // A commit, as Vercel records it.
    engineVersion: "d24fdb9bfcf3",
    // Board P28's "oggi 10:42".
    validatedAt: new Date(new Date().setHours(10, 42, 0, 0)),
    durationMs: 9_000,
    uploadedBy: operator.id,
    uploadedAt: new Date(),
  });
  return { operator: operator.id, report, files };
}

/**
 * Board P29: Biciclette v2, the correction of v1. It passes with v1's two warnings, which the
 * operator confirms to publish. Seeded after P6's capture, whose board still shows v1.
 */
export async function seedPackCorrection(db: Db, seeded: Awaited<ReturnType<typeof seedPacks>>) {
  const findings = seeded.report.findings.filter((f) => f.level === "warning");
  const warned = new Set(findings.map((x) => x.check));
  const report: PackReport = {
    ...seeded.report,
    ok: true,
    pack: { id: "biciclette", name: "Biciclette", sector: "biciclette", version: 2 },
    checks: PACK_CHECKS.map(([group, id]) => ({ id, group, status: warned.has(id) ? "warning" : "passed" })),
    findings,
    walks: seeded.report.walks.map((w) => ({ ...w, deadEnds: 0, incomplete: 0, priced: w.walks })),
  };
  const files = { ...seeded.files, "pack.json": seeded.files["pack.json"].replace('"version":1', '"version":2') };
  await db.insert(schema.industryPackVersions).values({
    packId: "biciclette",
    version: 2,
    files,
    filesSha256: filesDigest(files),
    report,
    products: [],
    engineVersion: "d24fdb9bfcf3",
    // Board P28's passing state: "oggi 11:05".
    validatedAt: new Date(new Date().setHours(11, 5, 0, 0)),
    durationMs: 9_000,
    uploadedBy: seeded.operator,
    uploadedAt: new Date(),
  });
}

/** Board P30: Biciclette v2 published today, the version a withdrawal is asked for. */
export async function publishPackCorrection(db: Db, seeded: Awaited<ReturnType<typeof seedPacks>>) {
  await db
    .update(schema.industryPackVersions)
    .set({ status: "published", publishedBy: seeded.operator, publishedAt: new Date(), warningsConfirmed: true })
    .where(and(eq(schema.industryPackVersions.packId, "biciclette"), eq(schema.industryPackVersions.version, 2)));
}

/** Board P31: a pack limited to some of the boards' tenants; the returned function opens it again. */
export async function limitPack(db: Db, operatorEmail: string, packId: string, chosen: Tenant[]) {
  const operator = await db.query.user.findFirst({ where: (u, { eq }) => eq(u.email, operatorEmail) });
  if (!operator) throw new Error(`no user ${operatorEmail}`);
  const ctx = { userId: operator.id, role: "platform-owner" };
  await platformPackService.setAccess(db, ctx, packId, {
    audience: "selected",
    tenantIds: chosen.map((t) => `${PREFIX}${t}`),
  });
  return () => platformPackService.setAccess(db, ctx, packId, { audience: "all", tenantIds: [] });
}

/** Board P21: the general settings as the board shows them, last changed by the operator on 18 December at 16:20. */
const boardSettings: Record<string, Record<string, unknown>> = {
  general: {
    productName: "[Nome prodotto]",
    defaultLocale: "it",
    timeZone: "Europe/Rome",
    supportEmail: "supporto@[dominio]",
    statusPageUrl: "https://status.[dominio]",
  },
  // Board P23. Sign-in emails would use it: the capture removes it after the shot.
  email: {
    senderName: "[Nome prodotto]",
    senderAddress: "no-reply@[dominio]",
    replyTo: "supporto@[dominio]",
    language: "recipient",
  },
  // Board P26, switched off: its notice and window are for days the capture never reaches.
  maintenance: {
    maintenance: false,
    expectedEnd: "",
    notice: "Domenica 22 dicembre dalle 22:00 alle 23:00 la piattaforma non è disponibile.",
    noticeFrom: "2030-12-20T08:00:00.000Z",
    noticeTo: "2030-12-22T22:00:00.000Z",
    windowStart: "2030-12-22T21:00:00.000Z",
    windowMinutes: 60,
  },
  // Board P24: eve's version of the month, 200 a month for each tenant, then eve stops.
  ai: { version: "2026.12", ownKeys: false, monthlyBudget: 200, atBudget: "stop" },
  // Board P25: a new tenant starts on Starter with a month's trial, CPQ, eve and the widget on.
  tenants: {
    plan: "starter",
    trialDays: 30,
    region: "eu-central",
    packId: null,
    capabilities: { cpq: true, eve: true, widget: true, api: false, sdk: false, mcp: false },
  },
  // Board P22. Sign-in reads it from the next request: the capture removes it after the shot.
  security: {
    signUp: "invite",
    domains: [],
    sessionDays: 7,
    codeAttempts: 5,
    codeMinutes: 10,
    inviteDays: 7,
    operatorPasskey: true,
    supportMinutes: 60,
  },
};

export async function seedSettings(db: Db, operatorEmail: string, section = "general") {
  const operator = await db.query.user.findFirst({ where: (u, { eq }) => eq(u.email, operatorEmail) });
  if (!operator) throw new Error(`no user ${operatorEmail}`);
  const values = boardSettings[section] ?? {};
  const updatedAt = new Date(Date.UTC(2026, 11, 18, 15, 20));
  await db
    .insert(schema.platformSettings)
    .values({ section, values, updatedBy: operator.id, updatedAt })
    .onConflictDoUpdate({
      target: schema.platformSettings.section,
      set: { values, updatedBy: operator.id, updatedAt },
    });
}

/** Back to the defaults, so a section's board values don't hold for the captures after it. */
export async function clearSettings(db: Db, section: string) {
  // The application can't delete settings: empty values read as the defaults.
  await db.update(schema.platformSettings).set({ values: {} }).where(eq(schema.platformSettings.section, section));
}

/**
 * Board B11 shows only the packs in the repository: the packs other runs uploaded are closed to every tenant (the
 * audience "selected" with nobody chosen) for the capture. Returns what puts them back.
 */
export async function onlyBuiltInPacks(db: Db) {
  const builtIn = new Set(["tende-pergole", "serramenti"]);
  const [packs, decided] = await Promise.all([
    db.select({ id: schema.industryPacks.id }).from(schema.industryPacks),
    db.select({ id: schema.industryPackAccess.packId }).from(schema.industryPackAccess),
  ]);
  const open = new Set(decided.map((r) => r.id));
  const closed = packs.map((p) => p.id).filter((id) => !builtIn.has(id) && !open.has(id));
  if (closed.length)
    await db
      .insert(schema.industryPackAccess)
      .values(closed.map((packId) => ({ packId, audience: "selected" as const, updatedBy: "boards" })));
  return async () => {
    if (closed.length)
      await db.delete(schema.industryPackAccess).where(inArray(schema.industryPackAccess.packId, closed));
  };
}

/**
 * Board Z5: the platform in maintenance until 22:00 in Rome, a far-off day so it never ends during the capture; and
 * board P21's name and status page, which the maintenance page shows.
 */
export async function seedMaintenance(db: Db) {
  const sections = {
    general: boardSettings.general ?? {},
    maintenance: { ...boardSettings.maintenance, maintenance: true, expectedEnd: "2099-12-22T21:00:00.000Z" },
  };
  for (const [section, values] of Object.entries(sections))
    await db
      .insert(schema.platformSettings)
      .values({ section, values })
      .onConflictDoUpdate({ target: schema.platformSettings.section, set: { values } });
}

/**
 * Boards P1 and P2: plans and status on seedPlatform's tenants, as board P1 draws them. Tende Ferri stands in for
 * Infissi Lombardi (on trial, 9 days left) and Vetreria Bassi is suspended.
 */
export async function seedTenantProfiles(db: Db, operatorId: string) {
  const now = Date.now();
  const profile = (
    key: Tenant,
    plan: "starter" | "professional",
    status = "active" as "active" | "trial" | "suspended",
  ) => ({
    organizationId: `${PREFIX}${key}`,
    plan,
    status,
    trialEndsAt: status === "trial" ? new Date(now + 8.5 * DAY) : null,
    suspendedReason: status === "suspended" ? "Fatture di ottobre e novembre non pagate" : null,
    updatedBy: operatorId,
  });
  // seedPlatform has just made the tenants again: their profiles and choices went with them.
  await db
    .insert(schema.tenantProfiles)
    .values([
      profile("aurora", "professional"),
      profile("ferri", "professional"),
      profile("ferri-tende", "starter", "trial"),
      profile("ricci", "starter"),
      profile("bassi", "professional", "suspended"),
    ]);
  // Board P2: Aurora has the SDK on; MCP is off, as no tenant has it yet.
  await db.insert(schema.organizationCapabilities).values({
    organizationId: `${PREFIX}aurora`,
    capability: "sdk",
    enabled: true,
    updatedBy: operatorId,
  });
}

/** Board Z10's frame: the platform's name, status page and support address, as boards P21 and Z5 have them. */
export async function seedGeneral(db: Db) {
  const values = boardSettings.general ?? {};
  await db
    .insert(schema.platformSettings)
    .values({ section: "general", values })
    .onConflictDoUpdate({ target: schema.platformSettings.section, set: { values } });
}

/** Board P4: three support accesses the operator opened, on the board's days. */
export async function seedSupportAccesses(db: Db, operatorId: string) {
  const rows = [
    ["aurora", new Date("2026-12-19T20:02:00Z"), "Ticket #482: prezzo RAL 9006", 30, "read"],
    ["ferri-tende", new Date("2026-12-18T11:40:00Z"), "Onboarding: import listino", 60, "full"],
    ["ferri", new Date("2026-12-16T09:15:00Z"), "Webhook verso ERP", 15, "read"],
  ] as const;
  for (const [key, at, reason, minutes, mode] of rows)
    await db.insert(schema.platformAuditLog).values({
      at,
      actorId: operatorId,
      action: "impersonation.start",
      touchedOrganizationId: `${PREFIX}${key}`,
      reason,
      details: { minutes, mode },
    });
}

/** Boards P8 and P12: the day's four actions and four emails, at the times the boards write (this evening's). */
export async function seedConsoleDay(db: Db, operatorId: string) {
  const at = (h: number, m: number) => {
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d;
  };
  await db.insert(schema.platformAuditLog).values([
    {
      at: at(20, 2),
      actorId: operatorId,
      action: "impersonation.start",
      touchedOrganizationId: `${PREFIX}aurora`,
      reason: "Ticket #482: prezzo RAL 9006",
      details: { minutes: 30, mode: "read" },
    },
    {
      at: at(19, 40),
      actorId: operatorId,
      action: "capability.update",
      touchedOrganizationId: `${PREFIX}ferri`,
      details: { capability: "mcp", enabled: true },
    },
    { at: at(18, 12), actorId: operatorId, action: "pack.publish", details: { packId: "serramenti", version: 2 } },
    {
      at: at(11, 5),
      actorId: operatorId,
      action: "tenant.create",
      touchedOrganizationId: `${PREFIX}ricci`,
      details: { plan: "pro", trial: true },
    },
  ]);
  await db.delete(schema.emailLog);
  await db.insert(schema.emailLog).values(
    (
      [
        [at(20, 14), "webhookFailing", "luca@auroratende.it", "delivered"],
        [at(19, 58), "site-request", "sara@auroratende.it", "delivered"],
        [at(19, 40), "sign-in-code", "marco@auroratende.it", "opened"],
        [at(18, 2), "quote", "ufficio@bianchicostruzioni.it", "bounced"],
      ] as const
    ).map(([when, template, recipient, status]) => ({ at: when, template, recipient, status, redirected: true })),
  );
}
