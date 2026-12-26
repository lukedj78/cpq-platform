/**
 * The organization the wireframes draw (Aurora Tende e Pergole), seeded through the services so a
 * screen can be rendered with the same data as its board and compared with it (board_check.py).
 * Only the clock is forced: versions and dates are written as the boards date them.
 */
import { createDb, type Db, schema, withTenant } from "@cpq-platform/db";
import { parseDrawing } from "@cpq-platform/engine";
import { builtInPacks } from "@cpq-platform/engine/packs";
import {
  apiKeyService,
  configurationService,
  configuratorService,
  customerService,
  dataTableService,
  documentPrefix,
  documentsService,
  engineTable,
  eveProposalsService,
  eveTestsService,
  filesDigest,
  modelService,
  type PriceListInput,
  platformPackService,
  priceListService,
  quoteService,
  runEngine,
  type ServiceContext,
  webhookService,
  widgetService,
} from "@cpq-platform/services";
import { and, desc, eq, inArray, max, ne } from "drizzle-orm";

const HOUR = 3_600_000;

interface BoardProduct {
  key: string;
  name: string;
  published: number;
  draft: { number: number; changes: number; status?: "in_review"; byEve?: boolean };
  tests: { passing: number; failing: number };
  hoursAgo: number;
  /** The last version as board D2 shows it: its hash and when it was published. */
  release?: { sha: string; at: Date };
  /** Board D2's model: 6 modules, 23 attributes, 17 rules (one of them the draft's), 9 constraints, 5 formulas, 14 prices. */
  rich?: boolean;
  /** The draft's changes as board D2 tells them, oldest first; otherwise renames. */
  history?: { channel: "ui" | "eve"; hoursAgo: number; command: Record<string, unknown> }[];
  /** Configurations saved on the last version. */
  configurations?: number;
}

const ref = (id: string) => ({ k: "ref", id });
const lit = (v: number | boolean | string) => ({ k: "lit", v });
const wide = { k: "cmp", op: ">", a: ref("larghezza"), b: lit(6000) };
const larghezza = { id: "larghezza", label: "Larghezza", module: "struttura", type: "integer", min: 1000, max: 6000 };

/** The model behind board D2's figures: every part valid, so it compiles and its tests run. */
function richModel(document: { model: Record<string, unknown>; priceLists: unknown[] }, key: string) {
  const modules = ["struttura", "copertura", "chiusure", "illuminazione", "automazione", "accessori"];
  document.model.modules = modules.map((id) => ({ id, label: id }));
  document.model.attributes = [
    larghezza,
    ...Array.from({ length: 22 }, (_, i) => ({
      id: `opzione_${i + 1}`,
      module: modules[i % modules.length],
      type: "boolean",
      required: false,
    })),
  ];
  document.model.rules = Array.from({ length: 17 }, (_, i) => i + 1)
    .filter((n) => n !== 7)
    .map((n) => ({
      id: `r_${String(n).padStart(2, "0")}`,
      priority: 0,
      when: wide,
      actions: [{ do: "setDefault", attr: `opzione_${n}`, value: true }],
    }));
  // The last one can never hold: board D2's "1 avviso".
  document.model.constraints = Array.from({ length: 9 }, (_, i) => ({
    id: `v_${i + 1}`,
    severity: "soft",
    expr: { k: "cmp", op: "<=", a: ref("larghezza"), b: lit(i === 8 ? 0 : 7000) },
    message: `Vincolo ${i + 1}`,
  }));
  document.model.formulas = Array.from({ length: 5 }, (_, i) => ({
    id: `f_${i + 1}`,
    label: `Formula ${i + 1}`,
    expr: { k: "arith", op: "*", a: ref("larghezza"), b: lit(1) },
  }));
  document.priceLists = [
    {
      schemaVersion: 1,
      id: "listino_base",
      version: 1,
      productId: key,
      currency: "EUR",
      rounding: "halfUp",
      vatBasisPoints: 2200,
      rules: Array.from({ length: 14 }, (_, i) => ({
        type: "fixed",
        id: `p_${i + 1}`,
        label: `Voce ${i + 1}`,
        amount: "10000",
      })),
    },
  ];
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
    release: { sha: "a91f3c2", at: new Date(Date.UTC(2026, 10, 12, 10, 42)) },
    rich: true,
    configurations: 128,
    history: [
      {
        channel: "ui",
        hoursAgo: 5,
        command: { type: "module.update", module: { id: "copertura", label: "Copertura" } },
      },
      { channel: "ui", hoursAgo: 3, command: { type: "attribute.update", attribute: { ...larghezza, max: 7000 } } },
      {
        channel: "eve",
        hoursAgo: 2,
        command: {
          type: "rule.add",
          rule: {
            id: "r_07",
            when: wide,
            actions: [{ do: "setDefault", attr: "opzione_7", value: true }],
            message: "Montante centrale per luci grandi",
          },
        },
      },
    ],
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
export async function seedTeam(db: Db, ctx: ServiceContext): Promise<Record<string, string>> {
  await db.update(schema.user).set({ name: "Luca D." }).where(eq(schema.user.id, ctx.userId));
  const stamp = Date.now();
  const team = [
    ["Giulia Ferri", "admin"],
    ["Marco Bassi", "modeler"],
    ["Sara Conti", "sales"],
  ] as const;
  const ids: Record<string, string> = { Luca: ctx.userId };
  for (const [i, [name, role]] of team.entries()) {
    const id = `board-${stamp}-${i}`;
    ids[name.split(" ")[0] ?? name] = id;
    await db.insert(schema.user).values({ id, name, email: `${id}@example.test`, emailVerified: true });
    await db
      .insert(schema.member)
      .values({ id, organizationId: ctx.organizationId, userId: id, role, createdAt: new Date() });
  }
  return ids;
}

/**
 * Board C2's people: Luca (the owner signed in), Giulia also an owner, Marco modeler, Sara sales, each last seen when
 * the board says, and Paolo invited as sales for five more days. Their addresses are the board's, so a person left
 * by an earlier run is removed first.
 */
export async function seedMembers(db: Db, ctx: ServiceContext) {
  const domain = "auroratende.it";
  const people = [
    ["Giulia Neri", "giulia", "owner", 24 * HOUR],
    ["Marco Bianchi", "marco", "modeler", 2 * HOUR],
    ["Sara Russo", "sara", "sales", 72 * HOUR],
  ] as const;
  const emails = ["luca", ...people.map(([, local]) => local)].map((local) => `${local}@${domain}`);
  await db.delete(schema.user).where(inArray(schema.user.email, emails));
  await db
    .update(schema.user)
    .set({ name: "Luca D.", email: `luca@${domain}` })
    .where(eq(schema.user.id, ctx.userId));
  const now = Date.now();
  for (const [i, [name, local, role, seen]] of people.entries()) {
    const id = `c2-${now}-${i}`;
    await db.insert(schema.user).values({ id, name, email: `${local}@${domain}`, emailVerified: true });
    await db
      .insert(schema.member)
      .values({ id, organizationId: ctx.organizationId, userId: id, role, createdAt: new Date(now + (i + 1) * 1000) });
    await db.insert(schema.session).values({
      id,
      token: id,
      userId: id,
      expiresAt: new Date(now + 24 * HOUR),
      createdAt: new Date(now - seen),
      updatedAt: new Date(now - seen),
    });
  }
  await db.insert(schema.invitation).values({
    id: `c2-${now}-invite`,
    organizationId: ctx.organizationId,
    email: `paolo@${domain}`,
    role: "sales",
    status: "pending",
    expiresAt: new Date(now + 5 * 24 * HOUR + HOUR),
    inviterId: ctx.userId,
  });
}

/** The boards' configurators (D43): Pergole and Tende da sole, both from the Tende e pergole pack; made on first use. */
export async function lineOf(db: Db, ctx: ServiceContext, key: string): Promise<string> {
  const name = key.startsWith("pb_") || key.startsWith("pa_") ? "Pergole" : "Tende da sole";
  const found = (await configuratorService.list(db, ctx)).find((c) => c.name === name);
  return found ? found.id : (await configuratorService.create(db, ctx, { name, sector: "tende-pergole" })).id;
}

/** `bulk: false` leaves out the 128 saved configurations behind D1's and D2's counts (G1 shows its own four). */
export async function seedCatalog(
  db: Db,
  ctx: ServiceContext,
  {
    bulk = true,
    names = {},
    published = {},
    review,
    model,
  }: {
    bulk?: boolean;
    names?: Record<string, string>;
    published?: Record<string, number>;
    /** The product whose draft waits for a review, in place of the catalogue's own. */
    review?: string;
    /** Changes a product's document before its versions are made (D29: the products that hold a data table). */
    model?: (document: { model: Record<string, unknown>; priceLists: unknown[] }, key: string) => void;
  } = {},
) {
  const now = Date.now();
  for (const entry of catalog) {
    const p = { ...entry, published: published[entry.key] ?? entry.published };
    if (review !== undefined) p.draft = { ...p.draft, status: p.key === review ? "in_review" : undefined };
    const at = new Date(now - p.hoursAgo * HOUR);
    const product = await modelService.createProduct(db, ctx, {
      configuratorId: await lineOf(db, ctx, p.key),
      key: p.key,
      name: names[p.key] ?? p.name,
    });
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
      const document = structuredClone(empty.document) as { model: Record<string, unknown>; priceLists: unknown[] };
      document.model.attributes = [{ id: "larghezza", type: "integer", min: 1000, max: 7000 }];
      if (p.rich) richModel(document, p.key);
      model?.(document, p.key);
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
            documentSha256: n === p.published && p.release ? p.release.sha.padEnd(64, "0") : `${"0".repeat(63)}${n}`,
            approvedBy: ctx.userId,
            publishedBy: ctx.userId,
            publishedAt:
              n === p.published && p.release
                ? p.release.at
                : new Date(at.getTime() - (p.published - n + 1) * 24 * HOUR),
          })
          .returning();
        base = v?.id ?? null;
      }
      await tx.update(schema.modelDrafts).set({ baseVersionId: base }).where(eqProduct(product.id));
    });
    const eve = { ...ctx, channel: p.draft.byEve ? ("eve" as const) : ctx.channel };
    const history =
      p.history ??
      Array.from({ length: p.draft.changes }, () => ({
        channel: eve.channel,
        hoursAgo: p.hoursAgo,
        command: { type: "product.rename", label: p.name },
      }));
    for (const change of history) {
      await modelService.applyCommand(db, { ...ctx, channel: change.channel }, product.id, change.command);
    }
    await withTenant(db, { organizationId: ctx.organizationId }, async (tx) => {
      const [draft] = await tx.select().from(schema.modelDrafts).where(eqProduct(product.id));
      if (!draft) throw new Error("no draft");
      // The log is append-only: back-date a change by taking it out and putting it back with its board time.
      const log = await tx
        .delete(schema.modelDraftCommands)
        .where(eq(schema.modelDraftCommands.draftId, draft.id))
        .returning();
      if (log.length) {
        await tx
          .insert(schema.modelDraftCommands)
          .values(log.map((c) => ({ ...c, createdAt: new Date(now - (history[c.seq - 1]?.hoursAgo ?? 0) * HOUR) })));
      }
      const [version] = await tx
        .select()
        .from(schema.modelVersions)
        .where(eq(schema.modelVersions.productId, product.id))
        .orderBy(desc(schema.modelVersions.number))
        .limit(1);
      if (version && p.configurations && bulk) {
        const [{ last } = { last: 0 }] = await tx
          .select({ last: max(schema.configurations.number) })
          .from(schema.configurations);
        await tx.insert(schema.configurations).values(
          Array.from({ length: p.configurations }, (_, i) => ({
            organizationId: ctx.organizationId,
            number: (last ?? 0) + i + 1,
            name: `Configurazione ${i + 1}`,
            productId: product.id,
            modelVersionId: version.id,
            selections: {},
            status: "incomplete",
            createdBy: ctx.userId,
            updatedBy: ctx.userId,
          })),
        );
      }
    });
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

/** A price list for the products G1 shows a price of: a saved price always has the VAT of one. */
export function withPriceList(document: { priceLists: unknown[] }, key: string) {
  if (document.priceLists.length) return;
  document.priceLists = [
    {
      schemaVersion: 1,
      id: "listino_base",
      version: 1,
      productId: key,
      currency: "EUR",
      rounding: "halfUp",
      vatBasisPoints: 2200,
      rules: [],
    },
  ];
}

/** Board G1's four configurations (saved with VAT, listed without): valid, quoted, incomplete, and one on an older version of PB-300. */
export async function seedConfigurations(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  const now = Date.now();
  const rows = [
    {
      product: "pb_300",
      name: "Bianchi Costruzioni",
      status: "valid",
      gross: "1026264",
      by: "Luca",
      daysAgo: 0,
      widget: true,
    },
    {
      product: "tb_120",
      name: "Rossi Maria",
      status: "valid",
      gross: "261080",
      by: "Giulia",
      daysAgo: 1,
      quoted: true,
    },
    { product: "tc_80", name: "Hotel Lido", status: "incomplete", gross: null, by: "Marco", daysAgo: 2 },
    {
      product: "pb_300",
      name: "Ristorante Il Faro",
      status: "valid",
      gross: "1337120",
      by: "Giulia",
      daysAgo: 21,
      old: true,
    },
  ];
  await withTenant(db, { organizationId: ctx.organizationId }, async (tx) => {
    for (const [i, r] of rows.entries()) {
      const [product] = await tx.select().from(schema.products).where(eq(schema.products.key, r.product));
      if (!product) throw new Error(`no product ${r.product}`);
      const versions = await tx
        .select()
        .from(schema.modelVersions)
        .where(eq(schema.modelVersions.productId, product.id))
        .orderBy(desc(schema.modelVersions.number));
      const version = r.old ? versions[1] : versions[0];
      if (!version) throw new Error(`${r.product} has no version`);
      // By the calendar, as the list reads it: a minute ago today, then midday one, two and 21 days back.
      const noon = new Date(now);
      noon.setHours(12, 0, 0, 0);
      const at = r.daysAgo ? new Date(noon.getTime() - r.daysAgo * 24 * HOUR) : new Date(now - 60_000);
      const by = team[r.by] ?? ctx.userId;
      const [configuration] = await tx
        .insert(schema.configurations)
        .values({
          organizationId: ctx.organizationId,
          number: 4 - i,
          name: r.name,
          source: r.widget ? "widget" : "team",
          productId: product.id,
          modelVersionId: version.id,
          selections: {},
          status: r.status,
          gross: r.gross,
          currency: r.gross ? "EUR" : null,
          createdBy: by,
          updatedBy: by,
          createdAt: at,
          updatedAt: at,
        })
        .returning();
      if (r.quoted && configuration && r.gross) {
        await tx.insert(schema.quotes).values({
          organizationId: ctx.organizationId,
          number: 1,
          configurationId: configuration.id,
          productId: product.id,
          modelVersionId: version.id,
          documentSha256: version.documentSha256,
          issuer: { name: "Aurora Tende e Pergole" },
          title: r.name,
          selections: {},
          evaluation: {},
          breakdown: {},
          priceDate: at.toISOString().slice(0, 10),
          gross: r.gross,
          currency: "EUR",
          createdBy: by,
          createdAt: at,
        });
      }
    }
  });
}

/** Board G5's five quotes: a draft, one sent, one accepted, one about to expire and one expired. */
export async function seedQuotes(
  db: Db,
  ctx: ServiceContext,
  team: Record<string, string>,
  /** Boards C23 and C24 have the first alone, at their own total. */
  only?: { gross: string },
) {
  const now = Date.now();
  const noon = new Date(now);
  noon.setHours(12, 0, 0, 0);
  const day = (n: number) => (n ? new Date(noon.getTime() - n * 24 * HOUR) : new Date(now - 60_000));
  const rows = [
    { number: 412, name: "Bianchi Costruzioni", gross: "1026264", daysAgo: 0, events: [] },
    { number: 410, name: "Hotel Lido", gross: "3842000", daysAgo: 3, events: [["sent", 1]] },
    {
      number: 402,
      name: "Rossi Maria",
      gross: "261100",
      daysAgo: 15,
      events: [
        ["sent", 12],
        ["accepted", 8],
      ],
    },
    { number: 391, name: "Ristorante Il Faro", gross: "1371280", daysAgo: 30, events: [["sent", 27]] },
    { number: 377, name: "Studio Verdi", gross: "587000", daysAgo: 40, events: [["sent", 36]] },
  ] as const;
  await withTenant(db, { organizationId: ctx.organizationId }, async (tx) => {
    const [product] = await tx.select().from(schema.products).where(eq(schema.products.key, "pb_300"));
    if (!product) throw new Error("no product pb_300");
    const [version] = await tx
      .select()
      .from(schema.modelVersions)
      .where(eq(schema.modelVersions.productId, product.id))
      .orderBy(desc(schema.modelVersions.number));
    if (!version) throw new Error("pb_300 has no version");
    const by = team.Luca ?? ctx.userId;
    for (const r of only ? [{ ...rows[0], ...only }] : rows) {
      const at = day(r.daysAgo);
      const [configuration] = await tx
        .insert(schema.configurations)
        .values({
          organizationId: ctx.organizationId,
          number: r.number,
          name: r.name,
          productId: product.id,
          modelVersionId: version.id,
          selections: {},
          status: "valid",
          gross: r.gross,
          currency: "EUR",
          createdBy: by,
          updatedBy: by,
          createdAt: at,
          updatedAt: at,
        })
        .returning();
      if (!configuration) throw new Error("configuration not saved");
      const [quote] = await tx
        .insert(schema.quotes)
        .values({
          organizationId: ctx.organizationId,
          number: r.number,
          configurationId: configuration.id,
          productId: product.id,
          modelVersionId: version.id,
          documentSha256: version.documentSha256,
          issuer: { name: "Aurora Tende e Pergole" },
          title: r.name,
          selections: {},
          evaluation: {},
          breakdown: {},
          priceDate: at.toISOString().slice(0, 10),
          gross: r.gross,
          currency: "EUR",
          createdBy: by,
          createdAt: at,
        })
        .returning();
      if (!quote) throw new Error("quote not saved");
      for (const [kind, daysAgo] of r.events) {
        await tx
          .insert(schema.quoteEvents)
          .values({ organizationId: ctx.organizationId, quoteId: quote.id, kind, by, at: day(daysAgo) });
      }
    }
  });
}

/** Boards C23 and C24: over the catalogue and its one quote, one configuration from the site and one Rule to find. */
export async function seedSearch(db: Db, ctx: ServiceContext) {
  await withTenant(db, { organizationId: ctx.organizationId }, async (tx) => {
    const [kept] = await tx.select().from(schema.quotes);
    if (!kept) throw new Error("no quote");
    await tx
      .update(schema.configurations)
      .set({ source: "widget" })
      .where(eq(schema.configurations.id, kept.configurationId));
    await tx.delete(schema.configurations).where(ne(schema.configurations.id, kept.configurationId));
    for (const d of await tx.select().from(schema.modelDrafts)) {
      const document = d.document as { model: { rules: { id: string }[]; constraints: unknown[] } };
      const rules = document.model.rules.filter((r) => r.id === "r_07").slice(0, 1);
      document.model.rules = rules.map((r) => ({ ...r, label: "montante centrale" }));
      document.model.constraints = [];
      await tx.update(schema.modelDrafts).set({ document }).where(eq(schema.modelDrafts.id, d.id));
    }
  });
}

/** Board G4's quote: PB-300 priced by the engine on a published version, issued today, not yet sent. */
export async function seedQuote(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  const modeler: ServiceContext = { ...ctx, userId: team.Marco ?? ctx.userId, role: "modeler" };
  const product = await modelService.createProduct(db, modeler, {
    configuratorId: await lineOf(db, ctx, "pb_300"),
    key: "pb_300",
    name: "Pergola bioclimatica PB-300",
  });
  const commands = [
    {
      type: "attribute.add",
      attribute: { id: "larghezza", label: "Larghezza", type: "integer", min: 2000, max: 7000 },
    },
    {
      type: "attribute.add",
      attribute: { id: "profondita", label: "Profondità", type: "integer", min: 2000, max: 6000 },
    },
    {
      type: "attribute.add",
      attribute: {
        id: "struttura",
        label: "Struttura",
        type: "enum",
        options: [{ id: "autoportante", label: "autoportante" }],
      },
    },
    {
      type: "attribute.add",
      attribute: { id: "colore", label: "Colore", type: "enum", options: [{ id: "ral7016", label: "RAL 7016" }] },
    },
    {
      type: "priceList.add",
      priceList: {
        schemaVersion: 1,
        id: "listino",
        version: 1,
        productId: "pb_300",
        currency: "EUR",
        rounding: "halfUp",
        vatBasisPoints: 2200,
        rules: [{ type: "fixed", id: "base", label: "Pergola", amount: "841200" }],
      },
    },
  ];
  for (const command of commands) await modelService.applyCommand(db, modeler, product.id, command);
  // The board's engine is v4: three earlier versions of the same model, then the one the review publishes.
  await withTenant(db, { organizationId: ctx.organizationId }, async (tx) => {
    const [draft] = await tx.select().from(schema.modelDrafts).where(eq(schema.modelDrafts.productId, product.id));
    if (!draft) throw new Error("no draft");
    for (let number = 1; number <= 3; number++) {
      await tx.insert(schema.modelVersions).values({
        organizationId: ctx.organizationId,
        productId: product.id,
        number,
        document: draft.document,
        documentSha256: `${"0".repeat(63)}${number}`,
        approvedBy: ctx.userId,
        publishedBy: modeler.userId,
      });
    }
  });
  await modelService.requestReview(db, modeler, product.id);
  await modelService.approve(db, ctx, product.id);
  const version = await modelService.publish(db, modeler, product.id);
  const sales: ServiceContext = { ...ctx, userId: team.Giulia ?? ctx.userId, role: "admin" };
  // The board's date and hour: 19 December 2026, created and priced at 09:12.
  const date = "2026-12-19";
  const createdAt = new Date(Date.UTC(2026, 11, 19, 9, 12));
  const configuration = await configurationService.save(db, sales, {
    versionId: version.id,
    date,
    input: {
      name: "Bianchi Costruzioni S.r.l.",
      selections: { larghezza: 4000, profondita: 3500, struttura: "autoportante", colore: "ral7016" },
    },
  });
  // Quote numbers and creation times are the service's own; the board's PR-2026-0412 is inserted as the
  // service would write it, priced by the same engine on the same version.
  return withTenant(db, { organizationId: ctx.organizationId }, async (tx) => {
    const [v] = await tx.select().from(schema.modelVersions).where(eq(schema.modelVersions.id, version.id));
    if (!v) throw new Error("no version");
    const selections = { larghezza: 4000, profondita: 3500, struttura: "autoportante", colore: "ral7016" };
    const result = runEngine(v.document as Parameters<typeof runEngine>[0], selections, date);
    if (!result.price.ok) throw new Error("not priced");
    const [quote] = await tx
      .insert(schema.quotes)
      .values({
        organizationId: ctx.organizationId,
        number: 412,
        configurationId: configuration.id,
        productId: product.id,
        modelVersionId: v.id,
        documentSha256: v.documentSha256,
        issuer: { name: "Aurora Tende e Pergole" },
        title: "Bianchi Costruzioni S.r.l.",
        selections,
        evaluation: result.evaluation,
        breakdown: result.price,
        priceDate: date,
        gross: result.price.gross,
        currency: result.price.currency,
        createdBy: sales.userId,
        createdAt,
      })
      .returning();
    if (!quote) throw new Error("quote not saved");
    // ADR 0021: the quote is its own position 1, as the service writes it.
    await tx.insert(schema.quotePositions).values({
      organizationId: ctx.organizationId,
      quoteId: quote.id,
      number: 1,
      configurationId: quote.configurationId,
      productId: quote.productId,
      modelVersionId: quote.modelVersionId,
      documentSha256: quote.documentSha256,
      title: quote.title,
      selections: quote.selections,
      evaluation: quote.evaluation,
      breakdown: quote.breakdown,
      priceDate: quote.priceDate,
      gross: quote.gross,
      currency: quote.currency,
      createdBy: quote.createdBy,
      createdAt,
    });
    return { id: quote.id };
  });
}

/**
 * Board G13's quote: G4's PB-300 and two awnings, TC-80 three times and TB-120, each frozen as the service freezes
 * a position. The awnings stand on PB-300's priced version (the boards' figures are theirs: 1.148,00 € and
 * 2.140,00 € net).
 */
export async function seedQuotePositions(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  const { id } = await seedQuote(db, ctx, team);
  await withTenant(db, { organizationId: ctx.organizationId }, async (tx) => {
    const [first] = await tx.select().from(schema.quotePositions).where(eq(schema.quotePositions.quoteId, id));
    if (!first) throw new Error("no position 1");
    const [configurator] = await tx
      .select({ id: schema.products.configuratorId })
      .from(schema.products)
      .where(eq(schema.products.id, first.productId));
    const others = [
      { key: "tc_80", name: "Tenda a caduta TC-80", net: "114800", quantity: 3, sizes: [2400, 2600], number: 413 },
      { key: "tb_120", name: "Tenda a bracci TB-120", net: "214000", quantity: 1, sizes: [4500, 3000], number: 414 },
    ];
    let n = 1;
    for (const o of others) {
      n += 1;
      const [product] = await tx
        .insert(schema.products)
        .values({
          organizationId: ctx.organizationId,
          configuratorId: configurator?.id ?? "",
          key: o.key,
          name: o.name,
          createdBy: ctx.userId,
        })
        .returning();
      if (!product) throw new Error("product not saved");
      const selections = {
        larghezza: o.sizes[0],
        profondita: o.sizes[1],
        struttura: "autoportante",
        colore: "ral7016",
      };
      const vat = ((BigInt(o.net) * 22n) / 100n).toString();
      const gross = (BigInt(o.net) + BigInt(vat)).toString();
      const breakdown = {
        ...(first.breakdown as Record<string, unknown>),
        lines: [{ id: "base", label: o.name, amount: o.net }],
        unitNet: o.net,
        lineTotal: o.net,
        net: o.net,
        vat,
        gross,
      };
      const [configuration] = await tx
        .insert(schema.configurations)
        .values({
          organizationId: ctx.organizationId,
          number: o.number,
          name: "Bianchi Costruzioni S.r.l.",
          productId: product.id,
          modelVersionId: first.modelVersionId,
          selections,
          status: "valid",
          gross,
          currency: "EUR",
          createdBy: first.createdBy,
          updatedBy: first.createdBy,
          createdAt: first.createdAt,
          updatedAt: first.createdAt,
        })
        .returning();
      if (!configuration) throw new Error("configuration not saved");
      await tx.insert(schema.quotePositions).values({
        organizationId: ctx.organizationId,
        quoteId: id,
        number: n,
        quantity: o.quantity,
        configurationId: configuration.id,
        productId: product.id,
        modelVersionId: first.modelVersionId,
        documentSha256: first.documentSha256,
        title: configuration.name,
        selections,
        evaluation: { ...(first.evaluation as Record<string, unknown>), values: selections },
        breakdown,
        priceDate: first.priceDate,
        gross,
        currency: "EUR",
        createdBy: first.createdBy,
        createdAt: first.createdAt,
      });
    }
  });
  // The board's two extra items, through the service as a seller adds them.
  for (const [label, amount] of [
    ["Trasporto · zona B", "18000"],
    ["Montaggio in quota", "45000"],
  ] as const)
    await quoteService.addExtra(db, ctx, id, { label, amount });
  return { id };
}

const eq_ = (id: string, v: string | boolean) => ({ k: "cmp", op: "==", a: ref(id), b: { k: "lit", v } });

/** Board G2's pergola: six steps, the central post rule R-07, a recess option the width rules out, and its prices. */
export async function seedConfigurator(
  db: Db,
  ctx: ServiceContext,
  team: Record<string, string>,
  /** Board D26 changes v3 and v4 and saves the configurations on v3, with their selections. */
  releases?: {
    document: (document: { model: Record<string, unknown> } & Record<string, unknown>, number: number) => unknown;
    sha: (number: number) => string | undefined;
    saved: (i: number) => { version: number; selections: Record<string, unknown> };
    /** Who approved each version and when it went out (board D11); by default the owner, today. */
    approvedBy?: (number: number) => string | undefined;
    publishedAt?: (number: number) => Date | undefined;
  },
) {
  const modeler: ServiceContext = { ...ctx, userId: team.Marco ?? ctx.userId, role: "modeler" };
  const product = await modelService.createProduct(db, modeler, {
    configuratorId: await lineOf(db, ctx, "pb_300"),
    key: "pb_300",
    name: "Pergola bioclimatica PB-300",
  });
  const modules = [
    ["dimensioni", "Dimensioni"],
    ["struttura", "Struttura"],
    ["copertura", "Copertura"],
    ["colore", "Colore"],
    ["accessori", "Accessori"],
    ["montaggio", "Montaggio"],
  ];
  const enumOf = (id: string, label: string, module: string, options: string[][], fallback?: string) => ({
    type: "attribute.add",
    attribute: {
      id,
      label,
      module,
      type: "enum",
      options: options.map(([o, l, description]) => ({ id: o, label: l, description })),
      default: fallback,
    },
  });
  const commands: Record<string, unknown>[] = [
    ...modules.map(([id, label]) => ({ type: "module.add", module: { id, label } })),
    {
      type: "attribute.add",
      attribute: {
        id: "larghezza",
        label: "Larghezza",
        module: "dimensioni",
        type: "quantity",
        unit: "mm",
        integer: true,
        min: 2000,
        max: 6000,
      },
    },
    {
      type: "attribute.add",
      attribute: {
        id: "profondita",
        label: "Profondità",
        module: "dimensioni",
        type: "quantity",
        unit: "mm",
        integer: true,
        min: 2000,
        max: 4500,
      },
    },
    {
      type: "attribute.add",
      attribute: {
        id: "montante_centrale",
        label: "Montante centrale",
        module: "struttura",
        type: "boolean",
        required: false,
        default: false,
      },
    },
    enumOf("installazione", "Tipo di installazione", "struttura", [
      ["autoportante", "Autoportante", "4 montanti, nessun fissaggio a parete"],
      ["addossata", "Addossata", "2 montanti, fissata alla facciata"],
      ["incasso", "A incasso", "Tra due pareti esistenti"],
    ]),
    enumOf(
      "lamelle",
      "Lamelle",
      "copertura",
      [
        ["orientabili", "Orientabili"],
        ["fisse", "Fisse"],
      ],
      "orientabili",
    ),
    enumOf(
      "colore",
      "Colore",
      "colore",
      [
        ["ral7016", "RAL 7016"],
        ["ral9010", "RAL 9010"],
      ],
      "ral7016",
    ),
    {
      type: "attribute.add",
      attribute: { id: "led", label: "Illuminazione LED", module: "accessori", type: "boolean", required: false },
    },
    enumOf(
      "montaggio",
      "Montaggio",
      "montaggio",
      [
        ["incluso", "Montaggio incluso"],
        ["escluso", "Solo fornitura"],
      ],
      "incluso",
    ),
    {
      type: "rule.add",
      rule: {
        id: "r_07",
        module: "struttura",
        priority: 0,
        when: { k: "cmp", op: ">", a: ref("larghezza"), b: lit(3600) },
        actions: [{ do: "require", attr: "montante_centrale", values: [true] }],
        message: "Obbligatorio oltre 3.600 mm di larghezza",
      },
    },
    {
      type: "constraint.add",
      constraint: {
        id: "incasso_larghezza",
        module: "struttura",
        severity: "hard",
        expr: {
          k: "or",
          xs: [
            { k: "not", a: eq_("installazione", "incasso") },
            { k: "cmp", op: "<=", a: ref("larghezza"), b: lit(3000) },
          ],
        },
        message: "A incasso arriva a 3.000 mm di larghezza",
      },
    },
    {
      type: "visual.set",
      visual: {
        kind: "plan",
        units: "mm",
        nodes: [
          { id: "telaio", part: "frame", params: { width: ref("larghezza"), depth: ref("profondita") } },
          { id: "p1", part: "post", params: { x: lit(0), y: lit(0) } },
          { id: "p2", part: "post", params: { x: ref("larghezza"), y: lit(0) } },
          { id: "p3", part: "post", params: { x: lit(0), y: ref("profondita") } },
          { id: "p4", part: "post", params: { x: ref("larghezza"), y: ref("profondita") } },
          {
            id: "centrale",
            part: "post",
            when: eq_("montante_centrale", true),
            params: {
              x: { k: "arith", op: "/", a: ref("larghezza"), b: lit(2) },
              y: ref("profondita"),
              accent: lit(true),
              label: lit("montante centrale · R-07"),
            },
          },
          {
            id: "lamelle",
            part: "member",
            repeat: { k: "fn", f: "floor", xs: [{ k: "arith", op: "/", a: ref("profondita"), b: lit(350) }] },
            params: { label: lit("lamelle"), size: lit(200) },
          },
        ],
      },
    },
    {
      type: "priceList.add",
      priceList: {
        schemaVersion: 1,
        id: "listino",
        version: 1,
        productId: "pb_300",
        currency: "EUR",
        rounding: "halfUp",
        vatBasisPoints: 2200,
        rules: [
          { type: "fixed", id: "base", label: "Base PB-300", amount: "618000" },
          {
            type: "fixed",
            id: "montante",
            label: "Montante centrale · R-07",
            when: eq_("montante_centrale", true),
            amount: "42000",
          },
          {
            type: "fixed",
            id: "addossata",
            label: "Addossata",
            when: eq_("installazione", "addossata"),
            amount: "-34000",
          },
          {
            type: "fixed",
            id: "lamelle",
            label: "Lamelle orientabili · 18 pz",
            when: eq_("lamelle", "orientabili"),
            amount: "126000",
          },
          {
            type: "fixed",
            id: "ral",
            label: "RAL 7016 · maggiorazione 8%",
            when: eq_("colore", "ral7016"),
            amount: "55200",
          },
        ],
      },
    },
  ];
  for (const command of commands) await modelService.applyCommand(db, modeler, product.id, command);
  // The boards' PB-300 is on its fourth release, signed a91f3c2 (D1, D2), and the configurator says so (G2):
  // the versions go in as a publication would put them, numbered and signed as the boards write them.
  await withTenant(db, { organizationId: ctx.organizationId }, async (tx) => {
    const [draft] = await tx.select().from(schema.modelDrafts).where(eq(schema.modelDrafts.productId, product.id));
    if (!draft) throw new Error("no draft");
    const document = draft.document as { model: Record<string, unknown> };
    for (let number = 1; number <= 4; number++) {
      await tx.insert(schema.modelVersions).values({
        organizationId: ctx.organizationId,
        productId: product.id,
        number,
        document: releases
          ? releases.document({ ...document, model: { ...document.model, version: number } }, number)
          : { ...document, model: { ...document.model, version: number } },
        documentSha256:
          releases?.sha(number) ?? (number === 4 ? "a91f3c2".padEnd(64, "0") : `${"0".repeat(63)}${number}`),
        approvedBy: releases?.approvedBy?.(number) ?? ctx.userId,
        publishedBy: modeler.userId,
        publishedAt: releases?.publishedAt?.(number),
      });
    }
    // The frame's count of saved configurations, as every board writes it: 128.
    const versions = await tx
      .select({ id: schema.modelVersions.id, number: schema.modelVersions.number })
      .from(schema.modelVersions)
      .where(eq(schema.modelVersions.productId, product.id))
      .orderBy(desc(schema.modelVersions.number));
    const [v4] = versions;
    if (!v4) throw new Error("no version");
    const [{ last } = { last: 0 }] = await tx
      .select({ last: max(schema.configurations.number) })
      .from(schema.configurations);
    await tx.insert(schema.configurations).values(
      Array.from({ length: 128 }, (_, i) => ({
        organizationId: ctx.organizationId,
        number: (last ?? 0) + i + 1,
        name: `Configurazione ${i + 1}`,
        productId: product.id,
        modelVersionId: releases ? (versions.find((v) => v.number === releases.saved(i).version)?.id ?? v4.id) : v4.id,
        selections: releases?.saved(i).selections ?? {},
        status: "incomplete" as const,
        createdBy: ctx.userId,
        updatedBy: ctx.userId,
      })),
    );
  });
  return product;
}

/**
 * Board D26: PB-300's v3 and v4 side by side. v4 widens the frame to 7.000 mm, swaps R-03 (a manual quote past
 * 5.000 mm) for R-07 (the central post past 4.500 mm) and raises the slats from 120,00 to 155,00 €. The 128 saved
 * configurations are on v3: 119 stay the same, 6 with orientable slats cost about 2,1 % more, 3 at 5.000 mm without
 * the central post are no longer valid.
 */
export async function seedVersionCompare(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  type Doc = {
    model: { attributes: Record<string, unknown>[]; rules: Record<string, unknown>[] } & Record<string, unknown>;
    priceLists: { rules: Record<string, unknown>[] }[];
  } & Record<string, unknown>;
  const gt = (id: string, n: number) => ({ k: "cmp", op: ">", a: ref(id), b: lit(n) });
  const require_ = (id: string, attr: string, over: number) => ({
    id,
    module: "struttura",
    priority: 0,
    when: gt("larghezza", over),
    actions: [{ do: "require", attr, values: [true] }],
  });
  const release = (base: Record<string, unknown>, number: number) => {
    const v4 = number >= 4;
    const doc = structuredClone(base) as Doc;
    doc.model.attributes = [
      ...doc.model.attributes.map((a) =>
        a.id === "larghezza" ? { ...a, module: "struttura", max: v4 ? 7000 : 6000 } : a,
      ),
      { id: "preventivo_manuale", label: "Preventivo manuale", module: "struttura", type: "boolean", required: false },
    ];
    const rules = doc.model.rules.filter((r) => r.id !== "r_07");
    doc.model.rules = [
      ...rules,
      v4 ? require_("r_07", "montante_centrale", 4500) : require_("r_03", "preventivo_manuale", 5000),
    ];
    for (const list of doc.priceLists)
      list.rules = list.rules.map((r) =>
        r.id === "base"
          ? { ...r, amount: "154700" }
          : r.id === "lamelle"
            ? { ...r, amount: v4 ? "15500" : "12000" }
            : r,
      );
    return doc;
  };
  const common = {
    profondita: 3000,
    installazione: "autoportante",
    colore: "ral9010",
    led: false,
    montaggio: "incluso",
  };
  const product = await seedConfigurator(db, ctx, team, {
    document: release,
    sha: (number) => (number === 3 ? "77c1e0a".padEnd(64, "0") : undefined),
    saved: (i) => ({
      version: 3,
      selections: {
        ...common,
        larghezza: i >= 6 && i < 9 ? 5000 : 3000,
        lamelle: i < 6 ? "orientabili" : "fisse",
        montante_centrale: false,
      },
    }),
  });
  const versions = await modelService.listVersions(db, ctx, product.id);
  const v4 = versions.find((v) => v.number === 4);
  if (!v4) throw new Error("no v4");
  return { product, to: v4.id };
}

/**
 * Board D40: v4 against a draft of Marco's that lowers the width asking for the central post to 4.200, narrows the
 * width, adds the heating with its rule and drops a constraint; two of the product's test cases change outcome.
 */
export async function seedCompareGraph(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  const { product, to } = await seedVersionCompare(db, ctx, team);
  const marco: ServiceContext = { ...ctx, userId: team.Marco ?? ctx.userId, role: "modeler" };
  // The versions went in by hand: the draft starts from the last one, as after a publication.
  const { document: base } = await modelService.getVersion(db, ctx, to);
  await withTenant(db, { organizationId: ctx.organizationId }, (tx) =>
    tx
      .update(schema.modelDrafts)
      .set({ baseVersionId: to, baseDocument: base })
      .where(eq(schema.modelDrafts.productId, product.id)),
  );
  if ((await modelService.getDraft(db, marco, product.id)).commandCount > 0)
    await modelService.discardDraft(db, marco, product.id);
  const { model } = (await modelService.getDraft(db, marco, product.id)).document;
  const width = model.attributes.find((a) => a.id === "larghezza");
  const post = model.rules.find((r) => r.id === "r_07");
  if (!width || !post) throw new Error("no width or no r_07");
  const at = (larghezza: number, status: string) => ({
    name: `Pergola da ${larghezza.toLocaleString("it-IT", { useGrouping: "always" })} mm`,
    selections: {
      larghezza,
      profondita: 3000,
      installazione: "autoportante",
      lamelle: "fisse",
      colore: "ral9010",
      montaggio: "incluso",
      montante_centrale: false,
    },
    expectation: { status },
  });
  await modelService.saveTestCase(db, marco, product.id, at(4300, "valid"));
  await modelService.saveTestCase(db, marco, product.id, at(4400, "valid"));
  const when = { k: "cmp", op: ">", a: ref("larghezza"), b: lit(4200) };
  for (const command of [
    { type: "attribute.update", attribute: { ...width, max: 6500 } },
    { type: "rule.update", rule: { ...post, when } },
    { type: "constraint.remove", id: "incasso_larghezza" },
    { type: "module.add", module: { id: "riscaldamento", label: "Riscaldamento" } },
    {
      type: "attribute.add",
      attribute: {
        id: "riscaldatore",
        label: "Riscaldatore",
        module: "riscaldamento",
        type: "boolean",
        required: false,
      },
    },
    {
      type: "rule.add",
      rule: {
        id: "r_21",
        module: "riscaldamento",
        priority: 0,
        when: { k: "cmp", op: "==", a: ref("lamelle"), b: lit("fisse") },
        actions: [{ do: "require", attr: "riscaldatore", values: [false] }],
      },
    },
  ])
    await modelService.applyCommand(db, marco, product.id, command);
  return product;
}

/**
 * Board D38: PB-300 with a Rule that wants no central post on fixed slats, against R-07 that wants one past 3.600 mm,
 * and one nothing sets off; two test cases fire the others.
 */
export async function seedDependencies(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  const product = await seedConfigurator(db, ctx, team);
  const marco: ServiceContext = { ...ctx, userId: team.Marco ?? ctx.userId, role: "modeler" };
  const rule = (id: string, attr: string, value: string | number | boolean, action: Record<string, unknown>) => ({
    type: "rule.add",
    rule: {
      id,
      module: "struttura",
      priority: 0,
      when: { k: "cmp", op: "==", a: ref(attr), b: lit(value) },
      actions: [action],
    },
  });
  for (const command of [
    rule("r_03", "lamelle", "fisse", { do: "exclude", attr: "montante_centrale", values: [true] }),
    rule("r_20", "montaggio", "escluso", { do: "setDefault", attr: "led", value: false }),
  ])
    await modelService.applyCommand(db, marco, product.id, command);
  for (const [name, selections] of [
    ["Pergola larga", { larghezza: 4000, montaggio: "incluso" }],
    ["Lamelle fisse", { larghezza: 3000, lamelle: "fisse", montaggio: "incluso" }],
  ] as const)
    await modelService.saveTestCase(db, marco, product.id, {
      name,
      selections,
      expectation: { status: "incomplete" },
    });
  return product;
}

/** Board D37: PB-300 with the central post's Rule on four conditions, three of them true, and two more Rules beside it. */
export async function seedRuleBuilder(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  const product = await seedDependencies(db, ctx, team);
  const marco: ServiceContext = { ...ctx, userId: team.Marco ?? ctx.userId, role: "modeler" };
  const { model } = (await modelService.getDraft(db, marco, product.id)).document;
  const rule = model.rules.find((r) => r.id === "r_07");
  const wide = rule?.when;
  await modelService.applyCommand(db, marco, product.id, {
    type: "rule.update",
    rule: {
      ...rule,
      when: {
        k: "and",
        xs: [
          wide,
          {
            k: "or",
            xs: [
              { k: "cmp", op: "==", a: ref("led"), b: lit(true) },
              { k: "in", a: ref("montaggio"), vs: ["incluso"] },
              { k: "in", a: ref("lamelle"), vs: ["fisse"] },
            ],
          },
        ],
      },
      message: "Montante centrale per luci grandi",
    },
  });
  return product;
}

/**
 * Board D11: PB-300's four versions, signed as the board writes them, approved by Giulia (v3, v4) and Luca (v1, v2)
 * on the board's dates, the 128 saved configurations on v4.
 */
export async function seedVersionHistory(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  const sha: Record<number, string> = { 1: "c31f8a0", 2: "0b9e44a", 3: "77c0d1e", 4: "a91f3c2" };
  const day: Record<number, string> = { 1: "2026-05-03", 2: "2026-06-18", 3: "2026-09-02", 4: "2026-11-12" };
  return seedConfigurator(db, ctx, team, {
    document: (document) => document,
    sha: (number) => sha[number]?.padEnd(64, "0"),
    saved: () => ({ version: 4, selections: {} }),
    approvedBy: (number) => (number >= 3 ? team.Giulia : undefined),
    publishedAt: (number) => (day[number] ? new Date(`${day[number]}T10:00:00Z`) : undefined),
  });
}

/** D11 and D28: the board's older versions deprecated in favour of the newest, as the boards show them. */
async function deprecateOlder(db: Db, ctx: ServiceContext, productId: string, numbers: number[]) {
  const versions = await modelService.listVersions(db, ctx, productId);
  const [newest] = versions;
  if (!newest) throw new Error("no published version");
  for (const v of versions.filter((x) => numbers.includes(x.number)))
    await modelService.deprecateVersion(db, ctx, {
      versionId: v.id,
      from: "2026-12-01",
      replacedBy: newest.id,
      notify: false,
    });
  return versions;
}

/** Board D11: the history, v1 to v3 deprecated. */
export async function seedDeprecatedHistory(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  const product = await seedVersionHistory(db, ctx, team);
  await deprecateOlder(db, ctx, product.id, [1, 2, 3]);
  return product;
}

/** Board D32: the history's draft with three changes, two of them eve's proposals accepted by Marco. */
export async function seedDiscardDraft(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  const product = await seedVersionHistory(db, ctx, team);
  const modeler: ServiceContext = { ...ctx, userId: team.Marco ?? ctx.userId, role: "modeler" };
  // The board's draft holds only its three changes.
  if ((await modelService.getDraft(db, modeler, product.id)).commandCount > 0)
    await modelService.discardDraft(db, modeler, product.id);
  const add = (id: string, channel: ServiceContext["channel"]) =>
    modelService.applyCommand(db, { ...modeler, channel }, product.id, {
      type: "attribute.add",
      attribute: { id, type: "boolean" },
    });
  await add("luce_led", "ui");
  await add("riscaldatore", "eve");
  await add("altoparlanti", "eve");
  return product;
}

/**
 * Board D27: the history of D11 with its draft approved, ready to publish as v5: Marco asked for the review,
 * Giulia approved it, and 42 test cases pass.
 */
export async function seedPublishVersion(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  const product = await seedDeprecatedHistory(db, ctx, team);
  for (let i = 0; i < 42; i++)
    await modelService.saveTestCase(db, ctx, product.id, { name: `Caso ${i + 1}`, selections: {}, expectation: {} });
  await modelService.requestReview(db, { ...ctx, userId: team.Marco ?? ctx.userId, role: "modeler" }, product.id);
  await modelService.approve(db, { ...ctx, userId: team.Giulia ?? ctx.userId }, product.id);
  return product;
}

/**
 * Board K5's queue: PB-300 sent yesterday by Luca (3 changes, 42 of 42 tests), TC-80 three days ago by Marco (7, one
 * test failing) and PA-200 today by Marco with eve's 12 proposals.
 */
export async function seedReviews(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  await seedCatalog(db, ctx, { bulk: false });
  const queue = [
    { key: "pb_300", more: 0, channel: "ui", by: ctx.userId, hoursAgo: 24 },
    { key: "tc_80", more: 5, channel: "ui", by: team.Marco ?? ctx.userId, hoursAgo: 72 },
    { key: "pa_200", more: 11, channel: "eve", by: team.Marco ?? ctx.userId, hoursAgo: 0 },
  ] as const;
  const products = await modelService.listProducts(db, ctx);
  for (const { key, more, channel, by, hoursAgo } of queue) {
    const product = products.find((p) => p.key === key);
    if (!product) throw new Error(`${key} is not in the catalogue`);
    for (let i = 0; i < more; i++)
      await modelService.applyCommand(db, { ...ctx, channel }, product.id, {
        type: "product.rename",
        label: `${product.name} ${i + 1}`,
      });
    await withTenant(db, { organizationId: ctx.organizationId }, (tx) =>
      tx
        .update(schema.modelDrafts)
        .set({ status: "in_review", reviewRequestedBy: by, updatedAt: new Date(Date.now() - hoursAgo * HOUR) })
        .where(eqProduct(product.id)),
    );
  }
}

/**
 * Board E4: the history's draft with the board's three rules in its words: R-07 (the central post past 4.500 mm),
 * C-12 (a recess at most 3.000 mm deep) and R-11 (LEDs need the motor, here the LED on a wide pergola).
 */
export async function seedSimulate(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  const product = await seedVersionHistory(db, ctx, team);
  const modeler: ServiceContext = { ...ctx, userId: team.Marco ?? ctx.userId, role: "modeler" };
  const apply = (command: Record<string, unknown>) => modelService.applyCommand(db, modeler, product.id, command);
  const ref = (id: string) => ({ k: "ref", id });
  const lit = (v: number | string | boolean) => ({ k: "lit", v });
  const draft = await modelService.getDraft(db, modeler, product.id);
  for (const r of draft.document.model.rules) await apply({ type: "rule.remove", id: r.id });
  for (const c of draft.document.model.constraints) await apply({ type: "constraint.remove", id: c.id });
  await apply({
    type: "rule.add",
    rule: {
      id: "r_07",
      priority: 0,
      when: { k: "cmp", op: ">", a: ref("larghezza"), b: lit(4500) },
      actions: [{ do: "require", attr: "montante_centrale", values: [true] }],
      message: "larghezza 5000 > 4500 ⇒ montante_centrale = richiesto",
    },
  });
  await apply({
    type: "constraint.add",
    constraint: {
      id: "c_12",
      severity: "hard",
      expr: {
        k: "or",
        xs: [
          { k: "not", a: { k: "cmp", op: "==", a: ref("installazione"), b: lit("incasso") } },
          { k: "cmp", op: "<=", a: ref("profondita"), b: lit(3000) },
        ],
      },
      message: "installazione = a_incasso ⇒ profondita ≤ 3000",
    },
  });
  await apply({
    type: "rule.add",
    rule: {
      id: "r_11",
      priority: 0,
      when: { k: "cmp", op: "==", a: ref("led"), b: lit(true) },
      actions: [{ do: "require", attr: "montante_centrale", values: [true] }],
      message: "led = si ⇒ motore richiesto · motore = Somfy io",
    },
  });
  return product;
}

/** Board D28: the same history with v1 and v2 deprecated, and the dialog open on v3. */
export async function seedDeprecateVersion(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  const product = await seedVersionHistory(db, ctx, team);
  const versions = await deprecateOlder(db, ctx, product.id, [1, 2]);
  const v3 = versions.find((v) => v.number === 3);
  if (!v3) throw new Error("no v3");
  return { product, version: v3.id };
}

/**
 * Board D45: TP-100, made from the Tende e pergole pack's v1 and published with the tenant's own price for the
 * square metre of awning, while the platform has published v2 (wider, and a dearer square metre). The pack's v2 is
 * shared by every tenant: an earlier run's is dropped by the capture script before.
 */
export async function seedPackUpdate(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  // A version is immutable once published: it keeps its number, date and people (v1, today), not the board's v3.
  const pergola = builtInPacks.find((p) => p.id === "tende-pergole");
  if (!pergola) throw new Error("no built-in Tende e pergole pack");
  const modeler = { ...ctx, userId: team.Marco ?? ctx.userId, role: "modeler" } as const;
  const product = await modelService.createFromPack(db, ctx, {
    configuratorId: await lineOf(db, ctx, "tp_100"),
    packId: "tende-pergole/tenda_pergola",
    name: "Tenda a pergola TP-100",
  });
  const draft = await modelService.getDraft(db, ctx, product.id);
  const list = draft.document.priceLists[0];
  const rule = list?.rules.find((r) => r.id === "mq_tende");
  if (!list || !rule) throw new Error("the pack's price list has no mq_tende");
  await modelService.applyCommand(db, modeler, product.id, {
    type: "priceRule.update",
    priceList: list.id,
    rule: { ...rule, amount: 5000 },
  });
  const rule0 = draft.document.model.rules.find((r) => r.id === "r_motore_sensori");
  if (!rule0) throw new Error("the pack's model has no r_motore_sensori");
  await modelService.applyCommand(db, modeler, product.id, { type: "rule.update", rule: { ...rule0, priority: 1 } });
  // Three changes of the tenant's own the pack never touches: they stay (D46 "Le altre 3 tue modifiche restano").
  for (const id of ["r_tende_altezza", "r_lamelle_telo", "r_bioclimatica_comando"]) {
    const own = draft.document.model.rules.find((r) => r.id === id);
    if (!own) throw new Error(`the pack's model has no ${id}`);
    await modelService.applyCommand(db, modeler, product.id, { type: "rule.update", rule: { ...own, priority: 2 } });
  }
  await modelService.requestReview(db, modeler, product.id);
  await modelService.approve(db, ctx, product.id);
  await modelService.publish(db, modeler, product.id);

  const files = { ...pergola.files };
  const next = pergola.version + 1;
  files["pack.json"] = JSON.stringify({ ...JSON.parse(files["pack.json"] ?? "{}"), version: next });
  const model = JSON.parse(files["tenda_pergola.model.json"] ?? "{}");
  const larghezza = model.attributes.find((a: { id: string }) => a.id === "larghezza");
  larghezza.max = 14000;
  model.rules = model.rules.filter((r: { id: string }) => r.id !== "r_motore_sensori");
  files["tenda_pergola.model.json"] = JSON.stringify(model);
  const prices = JSON.parse(files["tenda_pergola.prices.json"] ?? "[]");
  const mq = prices[0].rules.find((r: { id: string }) => r.id === "mq_tende");
  mq.amount = 6000;
  prices[0].rules.push({ ...mq, id: "mq_blackout", label: "Telo Blackout", amount: 7000 });
  files["tenda_pergola.prices.json"] = JSON.stringify(prices);
  const op = { userId: ctx.userId, role: "platform-owner" } as const;
  await platformPackService.upload(db, op, files, { walks: 30 });
  await platformPackService.publish(db, op, "tende-pergole", next, { confirmWarnings: true, walks: 30 });
  return product;
}

/**
 * Boards C7 and C29: the register's five entries of the evening, newest first. The people are the board's (Luca D.,
 * Marco B.), the API key and the MCP client write under their own names. Returns the id of Luca's entry (C29).
 * `phone`: the phone board's four entries.
 */
export async function seedAudit(db: Db, ctx: ServiceContext, opts: { phone?: boolean } = {}): Promise<string> {
  await db.update(schema.user).set({ name: "Luca D." }).where(eq(schema.user.id, ctx.userId));
  const marco = `c7-${Date.now()}-marco`;
  await db
    .insert(schema.user)
    .values({ id: marco, name: "Marco B.", email: `${marco}@example.test`, emailVerified: true });
  await db
    .insert(schema.member)
    .values({ id: marco, organizationId: ctx.organizationId, userId: marco, role: "admin", createdAt: new Date() });
  const at = (h: number, m: number, s: number) => {
    const d = new Date();
    d.setHours(h, m, s, 0);
    return d;
  };
  const rows = [
    [at(20, 14, 31), ctx.userId, "eve", "model.change", "product", { key: "pb_300", draft: 14 }],
    [
      at(20, 10, 2),
      ctx.userId,
      "ui",
      "proposal.accepted",
      "product",
      {
        key: "pb_300",
        draft: 14,
        proposal: "R-07",
        source: { device: "passkey MacBook", ip: "93.41.x.x" },
        command: { type: "rule.add", rule: { id: "R-07 larghezza > 4500 ⇒ montante_centrale" } },
      },
    ],
    [at(19, 58, 40), "cpq_live_7Fa2…", "api", "quote.created", "quote", {}],
    [at(19, 12, 15), marco, "ui", "member.role", "member", { name: "Sara", role: "sales" }],
    [at(18, 40, 9), "claude-desktop", "mcp", "model.read", "product", { key: "tb_120", version: 7 }],
  ] as const;
  // The phone board lists four of them: Marco's role change is not there.
  const shown = opts.phone ? rows.filter((r) => r[3] !== "member.role") : rows;
  const ids = await withTenant(db, { organizationId: ctx.organizationId }, (tx) =>
    tx
      .insert(schema.auditLog)
      .values(
        shown.map(([when, actorId, channel, action, subjectType, details]) => ({
          organizationId: ctx.organizationId,
          at: when,
          actorId,
          channel,
          action,
          subjectType,
          subjectLabel: action === "quote.created" ? "PR-2026-0412" : null,
          details,
        })),
      )
      .returning({ id: schema.auditLog.id, action: schema.auditLog.action }),
  );
  const luca = ids.find((r) => r.action === "proposal.accepted");
  if (!luca) throw new Error("audit seed failed");
  return luca.id;
}

/**
 * Board G8's three website requests: the pergola (G2's PB-300, drawn), the awning on arms and four drop awnings,
 * sent today at 10:42, yesterday at 18:10 and on the 17th, all still new.
 */
export async function seedSiteRequests(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  const pergola = await seedConfigurator(db, ctx, team);
  // G8's board names the pergola short.
  const awnings = [
    { key: "tb_120", name: "Tenda a bracci TB-120" },
    { key: "tc_80", name: "Tenda a caduta TC-80" },
  ];
  const products: { id: string }[] = [];
  for (const a of awnings) {
    const p = await modelService.createProduct(db, ctx, { configuratorId: await lineOf(db, ctx, a.key), ...a });
    products.push(p);
  }
  const now = new Date();
  const today = new Date(now);
  today.setHours(10, 42, 0, 0);
  const yesterday = new Date(now.getTime() - 24 * HOUR);
  yesterday.setHours(18, 10, 0, 0);
  const earlier = new Date(now.getTime() - 3 * 24 * HOUR);
  earlier.setHours(12, 0, 0, 0);
  await withTenant(db, { organizationId: ctx.organizationId }, async (tx) => {
    await tx.update(schema.products).set({ name: "Pergola PB-300" }).where(eqId(pergola.id));
    const versionOf = async (productId: string) => {
      const [v] = await tx
        .select()
        .from(schema.modelVersions)
        .where(eq(schema.modelVersions.productId, productId))
        .orderBy(desc(schema.modelVersions.number))
        .limit(1);
      if (v) return v;
      // An awning: its empty model with one measure, published once.
      const [draft] = await tx.select().from(schema.modelDrafts).where(eqProduct(productId));
      if (!draft) throw new Error("no draft");
      const document = structuredClone(draft.document) as { model: Record<string, unknown> };
      document.model.attributes = [{ id: "larghezza", type: "integer", min: 1000, max: 7000 }];
      const [created] = await tx
        .insert(schema.modelVersions)
        .values({
          organizationId: ctx.organizationId,
          productId,
          number: 1,
          document,
          documentSha256: `${"0".repeat(63)}1`,
          approvedBy: ctx.userId,
          publishedBy: ctx.userId,
        })
        .returning();
      if (!created) throw new Error("no version");
      return created;
    };
    const requests = [
      {
        product: pergola.id,
        name: "Luca Marini",
        email: "l.marini@esempio.it",
        phone: "333 000 1122",
        postcode: "24121",
        message: "Per il dehors del bar, vorrei montaggio a marzo.",
        selections: { larghezza: 4000, profondita: 3500, installazione: "autoportante", montante_centrale: true },
        gross: "1124000",
        at: today.getTime() < now.getTime() ? today : new Date(now.getTime() - 60_000),
        // CFG-2412-7KQ, as the board writes it: the number that scrambles to 7KQ, made in December 2024.
        number: 29717,
      },
      // The board's 2LP can't be written (no L in the alphabet): 2KP.
      { product: products[0]?.id, name: "Sara Conti", email: "sara.conti@esempio.it", at: yesterday, number: 3906 },
      { product: products[1]?.id, name: "B&B La Corte", email: "info@lacorte.example", at: earlier, number: 26122 },
    ];
    for (const r of requests) {
      if (!r.product) throw new Error("no product");
      const version = await versionOf(r.product);
      const [configuration] = await tx
        .insert(schema.configurations)
        .values({
          organizationId: ctx.organizationId,
          number: r.number,
          name: r.name,
          source: "widget",
          productId: r.product,
          modelVersionId: version.id,
          selections: r.selections ?? {},
          status: r.gross ? "valid" : "incomplete",
          gross: r.gross ?? null,
          currency: r.gross ? "EUR" : null,
          createdBy: "widget",
          updatedBy: "widget",
          createdAt: new Date(Date.UTC(2024, 11, 18, 12)),
          updatedAt: r.at,
        })
        .returning();
      if (!configuration) throw new Error("no configuration");
      await tx.insert(schema.siteRequests).values({
        organizationId: ctx.organizationId,
        configurationId: configuration.id,
        name: r.name,
        email: r.email,
        phone: r.phone ?? null,
        postcode: r.postcode ?? null,
        message: r.message ?? null,
        consentAt: r.at,
        locale: "it",
        createdAt: r.at,
      });
    }
  });
}

/** Board C8: the pergola and the awning on arms in the widget, the drop awning out, two domains allowed. */
/** `catalog`: the widget offers the products seedCatalog made (with versions), instead of three new drafts. */
export async function seedWidget(db: Db, ctx: ServiceContext, { catalog = false }: { catalog?: boolean } = {}) {
  // The board's tag names the organization `aurora-tende`: an earlier run that took the address gives it back.
  const { organization } = schema;
  await db
    .update(organization)
    .set({ slug: `aurora-tende-${Date.now()}` })
    .where(eq(organization.slug, "aurora-tende"));
  await db.update(organization).set({ slug: "aurora-tende" }).where(eq(organization.id, ctx.organizationId));
  const ids: string[] = [];
  if (catalog) {
    const rows = await withTenant(db, { organizationId: ctx.organizationId }, (tx) =>
      tx
        .select({ id: schema.products.id, key: schema.products.key })
        .from(schema.products)
        .where(inArray(schema.products.key, ["pb_300", "tb_120"])),
    );
    // The ones this organization has: the catalog's two, or only the configurator's pergola (H2, H3).
    ids.push(...["pb_300", "tb_120"].flatMap((k) => rows.find((r) => r.key === k)?.id ?? []));
  }
  for (const p of catalog
    ? []
    : [
        { key: "pb_300", name: "Pergola bioclimatica PB-300" },
        { key: "tb_120", name: "Tenda a bracci TB-120" },
        { key: "tc_80", name: "Tenda a caduta TC-80" },
      ]) {
    ids.push((await modelService.createProduct(db, ctx, { configuratorId: await lineOf(db, ctx, p.key), ...p })).id);
  }
  await widgetService.saveSettings(db, ctx, {
    enabled: true,
    showPrice: false,
    productIds: ids.slice(0, 2),
    allowedDomains: ["auroratende.it"],
  });
}

/** Board C6: the ERP and Zapier endpoints, and the three latest deliveries, last evening. */
export async function seedWebhooks(db: Db, ctx: ServiceContext) {
  const erp = await webhookService.create(db, ctx, {
    url: "https://erp.auroratende.it/hooks/cpq",
    description: "Gestionale",
    events: ["quote.created", "quote.accepted"],
  });
  const zapier = await webhookService.create(db, ctx, {
    url: "https://hooks.zapier.com/hooks/catch/8812",
    events: ["request.created"],
  });
  const at = (h: number, m: number, s: number) => {
    const d = new Date(Date.now() - 86_400_000);
    d.setUTCHours(h, m, s, 0);
    return d;
  };
  const rows = [
    [erp.endpoint.id, "quote.created", at(19, 41, 11), 402],
    [zapier.endpoint.id, "request.created", at(19, 58, 40), 318],
    [erp.endpoint.id, "quote.accepted", at(20, 14, 2), 1204],
  ] as const;
  await withTenant(db, { organizationId: ctx.organizationId }, async (tx) => {
    for (const [endpointId, eventType, createdAt, ms] of rows) {
      const eventId = `evt_board_${createdAt.getTime()}`;
      await tx.insert(schema.webhookDeliveries).values({
        organizationId: ctx.organizationId,
        endpointId,
        eventId,
        eventType,
        payload: { id: eventId, type: eventType, timestamp: createdAt.toISOString(), data: {} },
        status: "delivered",
        attempts: 1,
        nextAttemptAt: createdAt,
        lastResponseStatus: 200,
        lastDurationMs: ms,
        deliveredAt: createdAt,
        createdAt,
      });
    }
  });
}

/** Board C28: the acceptance that reached the ERP three times to no avail, its next attempt a quarter of an hour away. */
export async function seedFailedDelivery(db: Db, ctx: ServiceContext) {
  await seedWebhooks(db, ctx);
  // The hours of the board's evening, the day before, as Italy reads them.
  const at = (h: number, m: number) => {
    const d = new Date(Date.now() - 86_400_000);
    d.setUTCHours(h - 1, m, 2, 0);
    return d;
  };
  return withTenant(db, { organizationId: ctx.organizationId }, async (tx) => {
    const [endpoint] = await tx
      .select()
      .from(schema.webhookEndpoints)
      .where(eq(schema.webhookEndpoints.url, "https://erp.auroratende.it/hooks/cpq"));
    if (!endpoint) throw new Error("no endpoint");
    const organizationId = ctx.organizationId;
    const [delivery] = await tx
      .insert(schema.webhookDeliveries)
      .values({
        organizationId,
        endpointId: endpoint.id,
        eventId: "evt_8f21",
        eventType: "quote.accepted",
        payload: { type: "quote.accepted", data: { quote: "PR-2026-0402", total: "2611.00" } },
        status: "pending",
        attempts: 3,
        nextAttemptAt: at(20, 34),
        lastResponseStatus: 500,
        lastError: "HTTP 500",
        lastDurationMs: 1204,
        createdAt: at(20, 14),
      })
      .returning();
    if (!delivery) throw new Error("delivery not saved");
    for (const [i, minute] of [14, 15, 19].entries())
      await tx.insert(schema.webhookDeliveryAttempts).values({
        organizationId,
        deliveryId: delivery.id,
        attempt: i + 1,
        at: at(20, minute),
        responseStatus: 500,
        responseBody: '{"error":"db timeout"}',
        error: "HTTP 500",
        durationMs: 1204,
      });
    return delivery.id;
  });
}

/**
 * Board G26: the pergola of G2 in 3D. Its product comes from a pack whose part library draws the
 * model's visual block (frame, posts, louvres); the 3D view reads the library from that pack.
 */
export async function seedConfigurator3d(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  const product = await seedConfigurator(db, ctx, team);
  const arith = (op: string, a: unknown, b: unknown) => ({ k: "arith", op, a, b });
  const W = ref("W");
  const D = ref("D");
  const H = ref("H");
  const half = (x: unknown) => arith("/", x, lit(2));
  const box = (size: unknown[], at: unknown[], extra: Record<string, unknown> = {}) => ({
    shape: "box",
    size,
    at,
    material: lit("alluminio"),
    ...extra,
  });
  const library = {
    schemaVersion: "parts/0",
    product: "pb_300",
    units: "mm",
    vars: { W: [ref("telaio.width")], D: [ref("telaio.depth")], H: [lit(2500)] },
    parts: {
      post: [
        box(
          [lit(120), H, lit(120)],
          [
            arith("*", arith("-", ref("self.x"), half(W)), arith("/", arith("-", W, lit(120)), W)),
            half(H),
            arith("+", arith("*", ref("self.y"), arith("/", arith("-", D, lit(120)), D)), lit(60)),
          ],
        ),
      ],
      frame: [
        box([W, lit(180), lit(120)], [lit(0), arith("-", H, lit(90)), lit(60)]),
        box([W, lit(180), lit(120)], [lit(0), arith("-", H, lit(90)), arith("-", D, lit(60))]),
        box([lit(120), lit(180), D], [arith("-", half(W), lit(60)), arith("-", H, lit(90)), half(D)]),
        box([lit(120), lit(180), D], [arith("-", lit(60), half(W)), arith("-", H, lit(90)), half(D)]),
      ],
      member: [
        box(
          [arith("-", W, lit(240)), lit(25), lit(170)],
          [lit(0), arith("-", H, lit(70)), arith("*", arith("+", ref("i"), lit(0.5)), arith("/", D, ref("n")))],
          { rot: [lit(-20), lit(0), lit(0)] },
        ),
      ],
    },
    materials: { alluminio: { color: "#2E3236", roughness: 0.5, metallic: 0.3 } },
  };
  const files = {
    "pack.json": JSON.stringify({
      schemaVersion: 1,
      id: "pergole-tavole",
      name: "Pergole",
      sector: "pergole",
      version: 1,
      products: [
        { id: "pb_300", model: "pb_300.model.json", prices: "pb_300.prices.json", parts: "pb_300.parts.json" },
      ],
    }),
    "pb_300.parts.json": JSON.stringify(library),
  };
  await db
    .insert(schema.industryPacks)
    .values({ id: "pergole-tavole", name: "Pergole", sector: "pergole", createdBy: ctx.userId })
    .onConflictDoNothing();
  await db
    .insert(schema.industryPackVersions)
    .values({
      packId: "pergole-tavole",
      version: 1,
      files,
      filesSha256: filesDigest(files),
      // A whole report, even if empty: the packs list (P6) reads its findings and products.
      report: { ok: true, products: [], checks: [], findings: [], walks: [], fingerprint: "board" },
      products: [],
      engineVersion: "board",
      status: "withdrawn",
      uploadedBy: ctx.userId,
      publishedBy: ctx.userId,
      publishedAt: new Date(),
      withdrawnBy: ctx.userId,
      withdrawnAt: new Date(),
      withdrawReason: "Tavola G26",
    })
    .onConflictDoNothing();
  await withTenant(db, { organizationId: ctx.organizationId }, (tx) =>
    tx.update(schema.products).set({ sourcePack: "pergole-tavole@1" }).where(eq(schema.products.id, product.id)),
  );
  return product;
}

/**
 * Board C1, the home: December's 36 quotes worth 184.320 €, 7 of the 17 closed this month accepted (41%) against
 * 7 of 20 in November (35%), the four latest as the board lists them; PB-300's draft in review; three new requests
 * from the website, the oldest two days old; the ERP webhook failing since yesterday. The owner already has a
 * passkey, so the invitation to make one stays away as on the board.
 */
export async function seedHome(db: Db, ctx: ServiceContext) {
  await seedCatalog(db, ctx, { bulk: false, review: "pb_300" });
  const now = new Date();
  // It has been at work for months: the first steps (board B13) are behind it.
  await db
    .update(schema.organization)
    .set({ createdAt: new Date(now.getTime() - 120 * 86_400_000) })
    .where(eq(schema.organization.id, ctx.organizationId));
  const year = now.getFullYear();
  const month = now.getMonth();
  const on = (m: number, d: number, h = 11) => new Date(year, m, d, h, 0, 0, 0);
  type Kind = "sent" | "accepted" | "declined";
  const rows: { number: number; name: string; key: string; gross: string; at: Date; events: [Kind, Date][] }[] = [
    {
      number: 412,
      name: "Rossi Serramenti",
      key: "pb_300",
      gross: "842000",
      at: on(month, 16),
      events: [
        ["sent", on(month, 16, 15)],
        ["accepted", on(month, 19)],
      ],
    },
    {
      number: 411,
      name: "Hotel Lago Blu",
      key: "tb_120",
      gross: "1296000",
      at: on(month, 17),
      events: [["sent", on(month, 18)]],
    },
    { number: 410, name: "Studio Verdi", key: "pb_300", gross: "304360", at: on(month, 19), events: [] },
    // Created and sent in November, expired this month.
    {
      number: 409,
      name: "B&B La Corte",
      key: "tc_80",
      gross: "218000",
      at: on(month - 1, 12),
      events: [["sent", on(month - 1, 13)]],
    },
  ];
  // This month's other 33 quotes: 6 accepted and 9 declined, the rest sent; together with 412-410, 184.320 €.
  for (let i = 0; i < 33; i++) {
    const at = on(month, 1 + (i % 15));
    const close: Kind | null = i < 6 ? "accepted" : i < 15 ? "declined" : null;
    rows.push({
      number: 376 + i,
      name: `Cliente ${i + 1}`,
      key: "tb_120",
      gross: i === 32 ? "485640" : "484500",
      at,
      events: [["sent", on(month, 1 + (i % 15), 15)], ...(close ? [[close, on(month, 16)] as [Kind, Date]] : [])],
    });
  }
  // November's 20, all closed in November: 7 accepted, 13 declined.
  for (let i = 0; i < 20; i++)
    rows.push({
      number: 356 + i,
      name: `Cliente N${i + 1}`,
      key: "tb_120",
      gross: "300000",
      at: on(month - 1, 2 + i),
      events: [
        ["sent", on(month - 1, 2 + i, 15)],
        [i < 7 ? "accepted" : "declined", on(month - 1, 25)],
      ],
    });
  await withTenant(db, { organizationId: ctx.organizationId }, async (tx) => {
    const versionOf = async (key: string) => {
      const [product] = await tx.select().from(schema.products).where(eq(schema.products.key, key));
      if (!product) throw new Error(`no product ${key}`);
      const [version] = await tx
        .select()
        .from(schema.modelVersions)
        .where(eq(schema.modelVersions.productId, product.id))
        .orderBy(desc(schema.modelVersions.number))
        .limit(1);
      if (!version) throw new Error(`${key} has no version`);
      return { product, version };
    };
    const by = ctx.userId;
    for (const r of rows) {
      const { product, version } = await versionOf(r.key);
      const [configuration] = await tx
        .insert(schema.configurations)
        .values({
          organizationId: ctx.organizationId,
          number: r.number,
          name: r.name,
          productId: product.id,
          modelVersionId: version.id,
          selections: {},
          status: "valid",
          gross: r.gross,
          currency: "EUR",
          createdBy: by,
          updatedBy: by,
          createdAt: r.at,
          updatedAt: r.at,
        })
        .returning();
      if (!configuration) throw new Error("configuration not saved");
      const [quote] = await tx
        .insert(schema.quotes)
        .values({
          organizationId: ctx.organizationId,
          number: r.number,
          configurationId: configuration.id,
          productId: product.id,
          modelVersionId: version.id,
          documentSha256: version.documentSha256,
          issuer: { name: "Aurora Tende e Pergole" },
          title: r.name,
          selections: {},
          evaluation: {},
          breakdown: {},
          priceDate: r.at.toISOString().slice(0, 10),
          gross: r.gross,
          currency: "EUR",
          createdBy: by,
          createdAt: r.at,
        })
        .returning();
      if (!quote) throw new Error("quote not saved");
      for (const [kind, at] of r.events)
        await tx
          .insert(schema.quoteEvents)
          .values({ organizationId: ctx.organizationId, quoteId: quote.id, kind, by, at });
    }
    // Three requests from the website, still new: today, yesterday and two days ago.
    const { product, version } = await versionOf("pb_300");
    for (const [i, name] of ["Luca Marini", "Sara Conti", "Paolo Neri"].entries()) {
      const at = new Date(now.getTime() - i * 24 * HOUR - 60_000);
      const [configuration] = await tx
        .insert(schema.configurations)
        .values({
          organizationId: ctx.organizationId,
          number: 30_000 + i,
          name,
          source: "widget",
          productId: product.id,
          modelVersionId: version.id,
          selections: {},
          status: "incomplete",
          createdBy: "widget",
          updatedBy: "widget",
          createdAt: at,
          updatedAt: at,
        })
        .returning();
      if (!configuration) throw new Error("no configuration");
      await tx.insert(schema.siteRequests).values({
        organizationId: ctx.organizationId,
        configurationId: configuration.id,
        name,
        email: `richiesta-${i}@esempio.it`,
        consentAt: at,
        locale: "it",
        createdAt: at,
      });
    }
  });
  // The ERP's endpoint: four deliveries failed since yesterday evening.
  const erp = await webhookService.create(db, ctx, {
    url: "https://erp.auroratende.it/hooks/cpq",
    description: "il gestionale",
    events: ["quote.created"],
  });
  await withTenant(db, { organizationId: ctx.organizationId }, async (tx) => {
    for (let i = 0; i < 4; i++) {
      const createdAt = new Date(now.getTime() - 14 * HOUR + i * HOUR);
      const eventId = `evt_home_${createdAt.getTime()}`;
      await tx.insert(schema.webhookDeliveries).values({
        organizationId: ctx.organizationId,
        endpointId: erp.endpoint.id,
        eventId,
        eventType: "quote.created",
        payload: { id: eventId, type: "quote.created", timestamp: createdAt.toISOString(), data: {} },
        status: "failed",
        attempts: 5,
        nextAttemptAt: createdAt,
        lastResponseStatus: 502,
        lastDurationMs: 1200,
        createdAt,
      });
    }
  });
  await db.insert(schema.passkey).values({
    id: `board-passkey-${Date.now()}`,
    name: "MacBook",
    publicKey: "board",
    userId: ctx.userId,
    credentialID: `board-${Date.now()}`,
    counter: 0,
    deviceType: "multiDevice",
    backedUp: true,
    createdAt: now,
  });
}

/**
 * Boards D47 and D43 (Ar): the catalogue of D43, the site's widget offering PB-300, an empty line to delete
 * («Su misura») and «Coperture» with three products, archived by Sara on 2 December.
 */
export async function seedArchive(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  await seedCatalog(db, ctx);
  await seedQuotes(db, ctx, team);
  const pergola = (await modelService.listProductSummaries(db, ctx)).find((p) => p.key === "pb_300");
  await widgetService.saveSettings(db, ctx, {
    enabled: true,
    showPrice: false,
    productIds: pergola ? [pergola.id] : [],
    allowedDomains: [],
  });
  await configuratorService.create(db, ctx, { name: "Su misura", sector: null });
  const coperture = await configuratorService.create(db, ctx, { name: "Coperture", sector: "tende-pergole" });
  for (const [key, name] of [
    ["cv_10", "Copertura vetrata CV-10"],
    ["cp_20", "Copertura in policarbonato CP-20"],
    ["ca_30", "Copertura in alluminio CA-30"],
  ] as const)
    await modelService.createProduct(db, ctx, { configuratorId: coperture.id, key, name });
  await configuratorService.archive(db, ctx, coperture.id);
  await withTenant(db, { organizationId: ctx.organizationId }, (tx) =>
    tx
      .update(schema.configurators)
      .set({ archivedAt: new Date("2026-12-02T10:00:00Z"), archivedBy: team.Sara ?? ctx.userId })
      .where(eq(schema.configurators.id, coperture.id)),
  );
}

/** Board D1 (Ar): PA-200 archived by Sara on 2 December (D22). */
export async function seedArchivedProduct(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  const addossata = (await modelService.listProductSummaries(db, ctx)).find((p) => p.key === "pa_200");
  if (!addossata) throw new Error("PA-200 is not in the catalogue");
  await modelService.archiveProduct(db, ctx, addossata.id);
  await withTenant(db, { organizationId: ctx.organizationId }, (tx) =>
    tx
      .update(schema.products)
      .set({ archivedAt: new Date("2026-12-02T10:00:00Z"), archivedBy: team.Sara ?? ctx.userId })
      .where(eq(schema.products.id, addossata.id)),
  );
}

/** Boards G6, G7 and G17's customers: three companies and a person, with what was quoted to each. */
const CUSTOMERS = [
  {
    kind: "company",
    name: "Bianchi Costruzioni",
    sector: "Impresa edile",
    city: "Bergamo",
    vatNumber: "01987650163",
    email: "ufficio@bianchicostruzioni.it",
    phone: "035 123 4567",
    address: "Via Roma 4",
  },
  { kind: "company", name: "Hotel Lido", sector: "Hotel", city: "Rimini" },
  { kind: "person", name: "Rossi Maria", city: "Milano" },
  { kind: "company", name: "Ristorante Il Faro", sector: "Ristorazione", city: "Genova" },
] as const;

/**
 * The customers, and their quotes: on G6 each one's count and total (Bianchi 4 for 52.300 €, Hotel Lido 2 for
 * 38.420 €, Rossi Maria 1 for 2.611 €, Il Faro 2 for 13.712,80 €); on G7 Bianchi's three, a draft, one sent and one
 * accepted. Returns Bianchi's id.
 */
export async function seedCustomers(
  db: Db,
  ctx: ServiceContext,
  team: Record<string, string>,
  board: "G6" | "G7",
): Promise<string> {
  const quotes: Record<string, [number, string, ("sent" | "accepted")[]][]> =
    board === "G6"
      ? {
          "Bianchi Costruzioni": [
            [412, "1026264", []],
            [405, "1500000", ["sent"]],
            [399, "1203736", ["sent", "accepted"]],
            [380, "1500000", ["sent", "accepted"]],
          ],
          "Hotel Lido": [
            [410, "2000000", ["sent"]],
            [370, "1842000", ["sent", "accepted"]],
          ],
          "Rossi Maria": [[402, "261100", ["sent", "accepted"]]],
          "Ristorante Il Faro": [
            [391, "1000000", ["sent"]],
            [360, "371280", ["sent", "accepted"]],
          ],
        }
      : {
          "Bianchi Costruzioni": [
            [412, "1026264", []],
            [410, "3842000", ["sent"]],
            [402, "261100", ["sent", "accepted"]],
          ],
        };
  const by = team.Luca ?? ctx.userId;
  const at = new Date(Date.now() - 24 * HOUR);
  return withTenant(db, { organizationId: ctx.organizationId }, async (tx) => {
    const [product] = await tx.select().from(schema.products).where(eq(schema.products.key, "pb_300"));
    if (!product) throw new Error("no product pb_300");
    const [version] = await tx
      .select()
      .from(schema.modelVersions)
      .where(eq(schema.modelVersions.productId, product.id))
      .orderBy(desc(schema.modelVersions.number));
    if (!version) throw new Error("pb_300 has no version");
    let bianchi = "";
    for (const c of CUSTOMERS) {
      const [customer] = await tx
        .insert(schema.customers)
        .values({ organizationId: ctx.organizationId, ...c, createdBy: by })
        .returning();
      if (!customer) throw new Error("customer not saved");
      if (c.name === "Bianchi Costruzioni") bianchi = customer.id;
      for (const [number, gross, events] of quotes[c.name] ?? []) {
        const [configuration] = await tx
          .insert(schema.configurations)
          .values({
            organizationId: ctx.organizationId,
            number,
            name: c.name,
            productId: product.id,
            modelVersionId: version.id,
            selections: {},
            status: "valid",
            gross,
            currency: "EUR",
            customerId: customer.id,
            createdBy: by,
            updatedBy: by,
          })
          .returning();
        if (!configuration) throw new Error("configuration not saved");
        const [quote] = await tx
          .insert(schema.quotes)
          .values({
            organizationId: ctx.organizationId,
            number,
            configurationId: configuration.id,
            productId: product.id,
            modelVersionId: version.id,
            documentSha256: version.documentSha256,
            issuer: { name: "Aurora Tende e Pergole" },
            title: c.name,
            selections: {},
            evaluation: {},
            breakdown: {},
            priceDate: at.toISOString().slice(0, 10),
            gross,
            currency: "EUR",
            customerId: customer.id,
            createdBy: by,
            createdAt: at,
          })
          .returning();
        if (!quote) throw new Error("quote not saved");
        for (const kind of events)
          await tx
            .insert(schema.quoteEvents)
            .values({ organizationId: ctx.organizationId, quoteId: quote.id, kind, by, at });
      }
    }
    return bianchi;
  });
}

/**
 * Boards D30 and D31: the four price lists of the board (the 2027 base for everyone, resellers at −35 % on it for
 * three customers, the expired 2026 one, the Swiss draft) and PB-300's 4.000 × 3.500 saved, for D31's trial. The
 * boards' day is in January 2027. Returns the resellers' list.
 */
export async function seedPriceLists(
  db: Db,
  ctx: ServiceContext,
  team: Record<string, string>,
  { trial = false } = {},
): Promise<string> {
  if (trial) {
    await seedQuote(db, ctx, team);
    await withTenant(db, { organizationId: ctx.organizationId }, (tx) =>
      tx.update(schema.configurations).set({ name: "4.000 × 3.500" }),
    );
  }
  const terms: Omit<PriceListInput, "name"> = {
    basisPoints: 0,
    currency: "EUR",
    rounding: "halfUp",
    vatBasisPoints: 2200,
    audience: "everyone",
  };
  const list = async (name: string, more: Partial<PriceListInput> | null) => {
    const { id } = await priceListService.create(db, ctx, { name });
    if (more) await priceListService.save(db, ctx, id, { ...terms, name, ...more });
    return id;
  };
  const base = await list("Listino base 2027", { validFrom: "2027-01-01" });
  const resellers = await list("Rivenditori 2027", {
    baseListId: base,
    basisPoints: -3500,
    audience: "assigned",
    validFrom: "2027-01-01",
  });
  await list("Listino base 2026", { validTo: "2026-12-31" });
  const ch = await list("Export CH", null);
  await withTenant(db, { organizationId: ctx.organizationId }, (tx) =>
    tx
      .update(schema.priceLists)
      .set({ currency: "CHF", rateNumerator: 94, rateDenominator: 100, validFrom: "2027-03-01" })
      .where(eq(schema.priceLists.id, ch)),
  );
  for (const name of ["Ombre Sud", "Tende Veneto", "Sole & Vento"])
    await customerService.create(db, ctx, { kind: "company", name, priceListId: resellers });
  return resellers;
}

/**
 * Boards D18 and D29: the organization's four data tables as the boards list them (pack Tende's colours and fabrics,
 * its own profiles and zones), changed yesterday, three days, a month and two months ago. With `rows: "board"` the
 * colours hold D29's five rows; else 213, as D18 counts them.
 */
export async function seedDataTables(db: Db, ctx: ServiceContext, { rows = "all" }: { rows?: "all" | "board" } = {}) {
  const colours = boardColours(rows === "board");
  const tables = [
    { name: "colori_ral", pack: "tende-pergole", days: 1, ...colours },
    {
      name: "profili",
      pack: null,
      days: 3,
      label: "Profili alluminio",
      columns: [
        { id: "codice", label: "codice", type: "text" as const, key: "exact" as const },
        { id: "sezione_mm", label: "sezione", type: "integer" as const, unit: "mm" },
        { id: "peso_kg_m", label: "kg/m", type: "decimal" as const },
        { id: "costo_eur_m", label: "costo", type: "decimal" as const, unit: "€/m" },
      ],
      rows: Array.from({ length: 48 }, (_, i) => [`PRF-${100 + i}`, 120 + i, 4.82, 18.4]),
    },
    {
      name: "zone_consegna",
      pack: null,
      days: 30,
      label: "Zone di consegna",
      columns: [
        { id: "cap_da", label: "CAP da", type: "integer" as const, key: "upTo" as const },
        { id: "cap_a", label: "CAP a", type: "integer" as const },
        { id: "zona", label: "zona", type: "integer" as const },
      ],
      rows: Array.from({ length: 96 }, (_, i) => [1000 * (i + 1), 1000 * (i + 1) + 999, (i % 4) + 1]),
    },
    {
      name: "tessuti",
      pack: "tende-pergole",
      days: 60,
      label: "Tessuti",
      columns: [
        { id: "codice", label: "codice", type: "text" as const, key: "exact" as const },
        { id: "collezione", label: "collezione", type: "text" as const },
        { id: "gruppo_prezzo", label: "gruppo prezzo", type: "integer" as const },
      ],
      rows: Array.from({ length: 310 }, (_, i) => [`T-${2000 + i}`, "Tempotest", (i % 5) + 1]),
    },
  ];
  const ids: Record<string, string> = {};
  for (const t of tables) {
    const { id } = await dataTableService.create(db, ctx, {
      name: t.name,
      label: t.label,
      columns: t.columns,
      rows: t.rows,
    });
    ids[t.name] = id;
    await withTenant(db, { organizationId: ctx.organizationId }, (tx) =>
      tx
        .update(schema.dataTables)
        .set({ sourcePack: t.pack, updatedAt: new Date(Date.now() - t.days * 24 * HOUR) })
        .where(eq(schema.dataTables.id, id)),
    );
  }
  return ids;
}

/** D29: PB-300 and PA-200 hold the colours, and a formula reads them on the structure's colour (seedCatalog's `model`). */
export function holdColours(document: { model: Record<string, unknown> }, key: string) {
  if (key !== "pb_300" && key !== "pa_200") return;
  const model = document.model as { attributes: unknown[]; formulas?: unknown[]; tables?: unknown[] };
  model.attributes = [...model.attributes, { id: "colore_struttura", label: "Colore struttura", type: "string" }];
  model.tables = [engineTable({ name: "colori_ral", ...boardColours(true) })];
  model.formulas = [
    ...(model.formulas ?? []),
    {
      id: "maggiorazione_ral",
      label: "maggiorazione_ral",
      expr: {
        k: "lookup",
        table: "colori_ral",
        column: "supplemento_pct",
        keys: [{ k: "ref", id: "colore_struttura" }],
      },
    },
  ];
}

function boardColours(board: boolean) {
  const ral: [string, string, number, boolean][] = [
    ["7016", "Grigio antracite", 8, true],
    ["9010", "Bianco puro", 0, true],
    ["9006", "Alluminio brillante", 4, true],
    ["7022", "Grigio ombra", 8, true],
    ["9005", "Nero intenso", 8, false],
  ];
  const more = Array.from({ length: 213 - ral.length }, (_, i): [string, string, number, boolean] => [
    `${1000 + i}`,
    `RAL ${1000 + i}`,
    4,
    true,
  ]);
  return {
    label: "Colori RAL",
    columns: [
      { id: "codice", label: "codice", type: "text" as const, key: "exact" as const },
      { id: "nome", label: "nome", type: "text" as const },
      { id: "supplemento_pct", label: "supplemento", type: "decimal" as const, unit: "%" },
      { id: "attivo", label: "attivo", type: "boolean" as const },
    ],
    rows: board ? ral : [...ral, ...more],
  };
}

/**
 * Board G16's revisions of PR-2026-0412 (ADR 0022): Rev. 1 sent, Rev. 2 with the customer's discount and the fitting
 * at height, sent, then Rev. 3, a draft recalculated after PB-300 got a new version with dearer slats.
 */
export async function seedQuoteRevisions(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  const first = await seedQuote(db, ctx, team);
  const sales: ServiceContext = { ...ctx, userId: team.Giulia ?? ctx.userId, role: "admin" };
  const modeler: ServiceContext = { ...ctx, userId: team.Marco ?? ctx.userId, role: "modeler" };
  await quoteService.record(db, sales, first.id, "sent");
  const second = await quoteService.revise(db, sales, first.id, {
    recalculate: false,
    date: "2026-12-19",
    note: "Sconto cliente 5 %, aggiunto montaggio in quota",
  });
  await quoteService.addExtra(db, sales, second.id, { label: "Montaggio in quota", amount: "45000", quantity: 1 });
  await quoteService.record(db, sales, second.id, "sent");
  const [product] = await withTenant(db, { organizationId: ctx.organizationId }, (tx) =>
    tx.select({ id: schema.products.id }).from(schema.products).where(eq(schema.products.key, "pb_300")),
  );
  if (!product) throw new Error("no PB-300");
  await modelService.applyCommand(db, modeler, product.id, {
    type: "priceRule.add",
    priceList: "listino",
    rule: { type: "fixed", id: "lamelle", label: "Lamelle", amount: "49000" },
  });
  await modelService.requestReview(db, modeler, product.id);
  await modelService.approve(db, ctx, product.id);
  await modelService.publish(db, modeler, product.id);
  const third = await quoteService.revise(db, sales, second.id, { recalculate: true, date: "2026-12-20" });
  return { id: third.id, first: first.id };
}

/** Board D20: PB-300's drawing, and the test case the board tries it with. */
export async function seedDrawing(db: Db, ctx: ServiceContext, productId: string) {
  const read = parseDrawing(`view plan larghezza × profondita scale 1:50 {
  rect larghezza × profondita
  rect 200 × 200 at corners solid
  if montante_centrale: rect 200 × 200 at mid(bottom) accent
  line 200, 350 to larghezza - 200, 350 muted repeat 10 every 300
  dimension larghezza, profondita
}`);
  if (!read.ok) throw new Error(read.problem);
  await modelService.applyCommand(db, ctx, productId, { type: "drawing.set", drawing: read.drawing });
  await modelService.saveTestCase(db, ctx, productId, {
    name: "4.000 × 3.500 · montante centrale",
    selections: { larghezza: 4000, profondita: 3500, montante_centrale: true },
    expectation: {},
  });
}

/**
 * Board C5: the back office's key and the website's, used two minutes ago and yesterday, both Luca's, and Marco's test
 * key, never used. Permissions as the services name them today (the board's quote:read and model:write); the board's first characters.
 */
export async function seedApiKeys(db: Db, ctx: ServiceContext) {
  const team = await seedTeam(db, ctx);
  const marco: ServiceContext = { ...ctx, userId: team.Marco ?? ctx.userId, role: "admin" };
  const keys = [
    {
      who: ctx,
      name: "Gestionale",
      environment: "live" as const,
      scopes: ["configure", "quotes:read"],
      used: 2 * 60_000,
      start: "cpq_live_7Fa2",
    },
    {
      who: ctx,
      name: "Sito e-commerce",
      environment: "live" as const,
      scopes: ["configure"],
      used: 26 * HOUR,
      start: "cpq_live_Qe91",
    },
    {
      who: marco,
      name: "Test locale",
      environment: "test" as const,
      scopes: ["configure", "models:draft"],
      used: null,
      start: "cpq_test_08cd",
    },
  ];
  for (const k of keys) {
    const { view } = await apiKeyService.create(db, k.who, k);
    // The board's first characters (the real ones are random) and when each key was last used.
    await withTenant(db, { organizationId: ctx.organizationId }, (tx) =>
      tx
        .update(schema.apiKeys)
        .set({ start: k.start, lastUsedAt: k.used === null ? null : new Date(Date.now() - k.used) })
        .where(eq(schema.apiKeys.id, view.id)),
    );
  }
}

/**
 * Board C40: three agents people let in through the MCP. Claude Code for Luca (18 December, used two minutes ago),
 * Codex for Marco (12 December, yesterday) and Claude Desktop for Sara (3 December, never used).
 */
export async function seedAgents(db: Db, ctx: ServiceContext) {
  const team = await seedTeam(db, ctx);
  // Sara as board C2 names her: Sara R.
  if (team.Sara) await db.update(schema.user).set({ name: "Sara Russo" }).where(eq(schema.user.id, team.Sara));
  const days = (n: number) => new Date(Date.now() - n * 24 * HOUR);
  const agents = [
    { name: "Claude Code", who: ctx.userId, scopes: ["model:read", "model:write"], since: days(2), used: 2 * 60_000 },
    {
      name: "Codex",
      who: team.Marco ?? ctx.userId,
      scopes: ["configure", "quote:read"],
      since: days(8),
      used: 26 * HOUR,
    },
    { name: "Claude Desktop", who: team.Sara ?? ctx.userId, scopes: ["model:read"], since: days(17), used: null },
  ];
  for (const [i, a] of agents.entries()) {
    const clientId = `board-agent-${ctx.organizationId}-${i}`;
    await db
      .insert(schema.oauthClient)
      .values({ id: clientId, clientId, name: a.name, redirectUris: ["http://127.0.0.1/cb"] });
    await db.insert(schema.oauthConsent).values({
      id: `${clientId}-consent`,
      clientId,
      userId: a.who,
      referenceId: ctx.organizationId,
      scopes: a.scopes,
      createdAt: a.since,
      updatedAt: a.since,
    });
    if (a.used === null) continue;
    const at = new Date(Date.now() - a.used);
    await db.insert(schema.oauthAccessToken).values({
      id: `${clientId}-token`,
      token: `${clientId}-token`,
      clientId,
      userId: a.who,
      referenceId: ctx.organizationId,
      scopes: a.scopes,
      expiresAt: new Date(at.getTime() + HOUR),
      createdAt: at,
    });
  }
}

/** Board C9: the company's legal name, its VAT number and the address the board shows. */
export async function seedOrganizationData(db: Db, organizationId: string) {
  const { organization } = schema;
  await db
    .update(organization)
    .set({ slug: `aurora-tende-${Date.now()}` })
    .where(eq(organization.slug, "aurora-tende"));
  await db
    .update(organization)
    .set({
      name: "Aurora Tende e Pergole S.r.l.",
      slug: "aurora-tende",
      metadata: JSON.stringify({ country: "IT", currency: "EUR", vatNumber: "IT01234567890" }),
    })
    .where(eq(organization.id, organizationId));
}

/**
 * Boards C20 and C30: the board's own packs, «Tende e pergole» with 8 templates, 5 tables, 22 rules and 6 drawings, one
 * version behind, beside «Serramenti» and «Arredo su misura». The packs in the repository are closed for the capture;
 * what is returned opens them and closes the board's.
 */
export async function seedInstalledPack(db: Db, ctx: ServiceContext) {
  const base = builtInPacks.find((p) => p.id === "tende-pergole")?.products.find((p) => p.id.endsWith("pb_300"));
  if (!base) throw new Error("no built-in PB-300 template");
  const { drawing, ...model } = base.document.model;
  const [rule] = model.rules;
  if (!rule || !drawing) throw new Error("the PB-300 template has no rule or no drawing");
  const table = (id: string) => ({
    id,
    label: id,
    keys: [{ id: "codice", label: "Codice", match: "exact" as const }],
    columns: [{ id: "valore", label: "Valore" }],
    rows: [{ keys: ["a"], values: [1] }],
  });
  const templates = (labels: string[], tables: string[], rules: string[], drawings: number) =>
    labels.map((label, i) => ({
      id: `modello_${i + 1}`,
      document: {
        ...base.document,
        model: {
          ...model,
          label,
          tables: i === 0 ? tables.map(table) : [],
          constraints: [],
          rules: i === 0 ? rules.map((message, n) => ({ ...rule, id: `r_${n + 1}`, message })) : [],
          ...(i < drawings ? { drawing } : {}),
        },
      },
    }));
  const names = ["Pergola bioclimatica", "tenda a bracci", "tenda a caduta", "vela", "cappottina", "zip", "pensilina"];
  const rules = (n: number) => [
    "montante oltre 4,5 m",
    "motore per LED",
    ...Array.from({ length: n - 2 }, (_, i) => `regola ${i + 3}`),
  ];
  const tables = ["colori_ral", "tessuti", "zone_vento", "motori", "accessori"];
  const packs = [
    ["board-tende", "Tende e pergole", 9, null, templates([...names, "veranda"], tables, rules(22), 6)],
    ["board-tende", "Tende e pergole", 10, null, templates([...names, "veranda", "gazebo"], tables, rules(26), 6)],
    [
      "board-serramenti",
      "Serramenti",
      12,
      "Finestre, porte-finestre, scorrevoli, persiane. Profili, vetri, abachi.",
      templates(["Finestre", "porte", "persiane"], [], [], 0),
    ],
    [
      "board-arredo",
      "Arredo su misura",
      1,
      "Armadi, cabine armadio, librerie.",
      templates(["Armadi", "librerie"], [], [], 0),
    ],
  ] as const;
  for (const [id, name, version, description, products] of packs) {
    await db.insert(schema.industryPacks).values({ id, name, sector: name, createdBy: "board" }).onConflictDoNothing();
    await db.insert(schema.industryPackVersions).values({
      packId: id,
      version,
      files: {},
      filesSha256: `board-${id}-${version}`,
      report: { ok: true, pack: { id, name, version, description }, products: [], checks: [], findings: [] },
      products,
      engineVersion: "board",
      status: "published",
      uploadedBy: "board",
      publishedBy: "board",
      publishedAt: new Date(),
    });
  }
  // Every other pack, those the console's captures left too, is closed for the capture, then as it was.
  const mine = new Set<string>(packs.map(([id]) => id));
  const everyPack = async () =>
    (await db.select({ id: schema.industryPacks.id }).from(schema.industryPacks)).map((p) => p.id);
  const others = [...new Set([...builtInPacks.map((p) => p.id), ...(await everyPack())])].filter((id) => !mine.has(id));
  const before = await db
    .select()
    .from(schema.industryPackAccess)
    .where(inArray(schema.industryPackAccess.packId, others));
  const close = (packIds: string[]) =>
    db
      .insert(schema.industryPackAccess)
      .values(packIds.map((packId) => ({ packId, audience: "selected" as const, updatedBy: "board" })))
      .onConflictDoUpdate({ target: schema.industryPackAccess.packId, set: { audience: "selected" } });
  await close(others);
  await withTenant(db, { organizationId: ctx.organizationId }, (tx) =>
    tx
      .insert(schema.organizationPacks)
      .values({ organizationId: ctx.organizationId, packId: "board-tende", version: 9, updatedBy: ctx.userId }),
  );
  return async () => {
    await db.delete(schema.industryPackAccess).where(inArray(schema.industryPackAccess.packId, others));
    if (before.length) await db.insert(schema.industryPackAccess).values(before);
    await close([...mine]);
  };
}

/** Board C10: Luca with a passkey on the MacBook and one on the iPhone, signed in from the Mac and from the iPhone. */
export async function seedProfile(db: Db, ctx: ServiceContext) {
  const email = "luca@auroratende.it";
  await db.delete(schema.user).where(and(eq(schema.user.email, email), ne(schema.user.id, ctx.userId)));
  await db.update(schema.user).set({ email }).where(eq(schema.user.id, ctx.userId));
  const now = Date.now();
  await db
    .update(schema.session)
    .set({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" })
    .where(eq(schema.session.userId, ctx.userId));
  await db.insert(schema.session).values({
    id: `board-phone-${now}`,
    token: `board-phone-${now}`,
    userId: ctx.userId,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
    createdAt: new Date(now - 24 * HOUR),
    updatedAt: new Date(now - 24 * HOUR),
    expiresAt: new Date(now + 24 * HOUR),
  });
  await db.insert(schema.passkey).values(
    ["MacBook", "iPhone"].map((name, i) => ({
      id: `board-${name}-${now}`,
      name,
      publicKey: "board",
      userId: ctx.userId,
      credentialID: `board-${name}-${now}`,
      counter: 0,
      deviceType: "multiDevice",
      backedUp: true,
      createdAt: new Date(now + i),
    })),
  );
}

/** Board C25: Marco's page, two passkeys, in the app today at 9:12, and the last three things he did. */
export async function seedMember(db: Db, ctx: ServiceContext): Promise<string> {
  const [marco] = await db
    .select({ id: schema.member.id, userId: schema.member.userId })
    .from(schema.member)
    .innerJoin(schema.user, eq(schema.user.id, schema.member.userId))
    .where(and(eq(schema.member.organizationId, ctx.organizationId), eq(schema.user.email, "marco@auroratende.it")));
  if (!marco) throw new Error("no Marco");
  const { id, userId } = marco;
  const seen = new Date();
  seen.setHours(9, 12, 0, 0);
  await db.update(schema.session).set({ updatedAt: seen }).where(eq(schema.session.userId, userId));
  await db
    .update(schema.member)
    .set({ createdAt: new Date("2026-09-03T09:00:00Z") })
    .where(eq(schema.member.id, id));
  await db.insert(schema.passkey).values(
    ["MacBook", "iPhone"].map((name) => ({
      id: `${userId}-${name}`,
      name,
      publicKey: "board",
      userId,
      credentialID: `${userId}-${name}`,
      counter: 0,
      deviceType: "multiDevice",
      backedUp: true,
      createdAt: seen,
    })),
  );
  const yesterday = Date.now() - 24 * HOUR;
  const rows = [
    [new Date(yesterday), "proposal.accepted", { key: "pb_300", draft: 14, proposal: "R-07" }],
    [new Date(yesterday - 60_000), "model.review_requested", { key: "pb_300", draft: 14 }],
    [new Date("2026-12-03T09:00:00Z"), "product.created", { key: "pa_200" }],
  ] as const;
  await withTenant(db, { organizationId: ctx.organizationId }, (tx) =>
    tx.insert(schema.auditLog).values(
      rows.map(([at, action, details]) => ({
        organizationId: ctx.organizationId,
        at,
        actorId: userId,
        channel: "ui" as const,
        action,
        subjectType: "product",
        details,
      })),
    ),
  );
  return id;
}

/** Board B4: Giulia invites Marco as a modeler. Returns the link's id. */
export async function seedInvitation(db: Db, ctx: ServiceContext) {
  await db.update(schema.user).set({ name: "Giulia Neri" }).where(eq(schema.user.id, ctx.userId));
  const id = `b4-${Date.now()}`;
  await db.insert(schema.invitation).values({
    id,
    organizationId: ctx.organizationId,
    email: "marco@auroratende.it",
    role: "modeler",
    status: "pending",
    expiresAt: new Date(Date.now() + 7 * 24 * HOUR),
    inviterId: ctx.userId,
  });
  return id;
}

/** Board C21's four notices, unread: two of them wait for the owner. */
export async function seedNotifications(db: Db, ctx: ServiceContext) {
  const MINUTE = 60_000;
  const rows = [
    [
      "eve_done",
      { runId: "board", work: "documents", subject: "il listino 2027", product: "PA-200", proposals: 12 },
      8 * MINUTE,
    ],
    ["site_request", { requestId: "board", name: "Luca Marini", product: "PB-300" }, 42 * MINUTE],
    ["review_requested", { productId: "board", product: "PB-300", draft: 14, version: 5 }, 61 * MINUTE],
    ["webhook_failing", { endpointId: "board", host: "erp.auroratende.it" }, 25 * 60 * MINUTE],
  ] as const;
  const now = Date.now();
  await withTenant(db, ctx, (tx) =>
    tx.insert(schema.notifications).values(
      rows.map(([kind, details, before]) => ({
        organizationId: ctx.organizationId,
        userId: ctx.userId,
        kind,
        details,
        createdAt: new Date(now - before),
      })),
    ),
  );
}

/** Board E6: the three runs it lists, the newest of the product. */
export async function seedTestRuns(db: Db, ctx: ServiceContext, productId: string) {
  const { modelTestRuns } = schema;
  const row = { organizationId: ctx.organizationId, productId, documentSha256: "0".repeat(64), startedBy: ctx.userId };
  // The board's third run was started by the account the continuous integration publishes with.
  const ci = `ci-${ctx.organizationId}`;
  await db.insert(schema.user).values({ id: ci, name: "CI", email: `${ci}@example.com` });
  const at = (day: number, hour: number, minute: number) => new Date(2026, 11, day, hour, minute);
  await withTenant(db, { organizationId: ctx.organizationId }, (tx) =>
    tx.insert(modelTestRuns).values([
      {
        ...row,
        number: 126,
        target: "version",
        targetNumber: 4,
        passed: 42,
        total: 42,
        durationMs: 401,
        reason: "publish",
        startedBy: ci,
        channel: "ui",
        startedAt: at(19, 16, 0),
      },
      {
        ...row,
        number: 127,
        target: "draft",
        targetNumber: 14,
        passed: 42,
        total: 42,
        durationMs: 398,
        reason: "manual",
        channel: "eve",
        startedAt: at(20, 9, 10),
      },
      {
        ...row,
        number: 128,
        target: "draft",
        targetNumber: 14,
        passed: 41,
        total: 42,
        durationMs: 412,
        reason: "manual",
        channel: "ui",
        startedAt: at(20, 10, 44),
      },
    ]),
  );
}

/**
 * Boards H6 and H7: the pergola asks how it is installed before how deep it is, so «A incasso» stays in sight when the
 * depth rules it out; and a request sent from the widget, whose code the visitor comes back with.
 */
export async function widgetBoardPergola(db: Db, ctx: ServiceContext) {
  const product = (await modelService.listProducts(db, ctx)).find((p) => p.key === "pb_300");
  if (!product) throw new Error("PB-300 is not in the catalogue");
  const { document } = await modelService.getDraft(db, ctx, product.id);
  const ids = document.model.attributes.map((a) => a.id);
  const commands = [
    { type: "model.reorder", attributes: ["larghezza", "installazione", ...ids] },
    {
      type: "constraint.update",
      constraint: {
        id: "incasso_larghezza",
        module: "struttura",
        severity: "hard",
        expr: {
          k: "or",
          xs: [
            { k: "not", a: eq_("installazione", "incasso") },
            { k: "cmp", op: "<=", a: ref("profondita"), b: lit(3000) },
          ],
        },
        message: "«A incasso» funziona fino a 3.000 mm di profondità.",
      },
    },
  ];
  for (const command of commands) await modelService.applyCommand(db, ctx, product.id, command);
  await modelService.requestReview(db, { ...ctx, userId: "marco-review", role: "modeler" }, product.id);
  await modelService.approve(db, ctx, product.id);
  await modelService.publish(db, ctx, product.id);
  const [org] = await db
    .select({ slug: schema.organization.slug })
    .from(schema.organization)
    .where(eq(schema.organization.id, ctx.organizationId));
  const date = new Date().toISOString().slice(0, 10);
  const at = { organizationSlug: org?.slug ?? "", productKey: "pb_300", date };
  const { versionId } = await widgetService.load(db, at);
  const sent = await widgetService.submit(db, {
    ...at,
    versionId,
    selections: { larghezza: 4000, profondita: 3500, installazione: "autoportante", colore: "ral7016" },
    contact: {
      name: "Luca Marini",
      email: "l.marini@example.com",
      phone: "",
      postcode: "24121",
      message: "",
      consent: true,
    },
    locale: "it",
  });
  return sent.code;
}

/**
 * Board F10: PA-200's sources, the price list and the spec sheet uploaded on 2 December and Marco's interview
 * yesterday. Their bytes are not in a store here: the page lists what the database records.
 */
export async function seedSources(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  await seedCatalog(db, ctx);
  const product = (await modelService.listProductSummaries(db, ctx)).find((p) => p.key === "pa_200");
  if (!product) throw new Error("PA-200 is not in the catalogue");
  const modeler: ServiceContext = { ...ctx, userId: team.Marco ?? ctx.userId, role: "modeler" };
  const yesterday = new Date(Date.now() - 24 * 3600 * 1000);
  const files = [
    {
      name: "intervista_marco.md",
      contentType: "text/markdown",
      size: 9_000,
      pages: null,
      kind: "interview",
      at: yesterday,
    },
    {
      name: "scheda_PA200.pdf",
      contentType: "application/pdf",
      size: 1_100_000,
      pages: 12,
      kind: "spec_sheet",
      at: new Date("2026-12-02T10:00:00Z"),
    },
    {
      name: "listino_2027.pdf",
      contentType: "application/pdf",
      size: 3_200_000,
      pages: 48,
      kind: "price_list",
      at: new Date("2026-12-02T09:00:00Z"),
    },
  ];
  for (const f of files) {
    const { id } = await documentsService.record(
      db,
      modeler,
      {
        productId: product.id,
        name: f.name,
        contentType: f.contentType,
        sizeBytes: f.size,
        pathname: `${documentPrefix(ctx.organizationId)}board/${f.name}`,
      },
      f.at,
    );
    await withTenant(db, { organizationId: ctx.organizationId }, (tx) =>
      tx.update(schema.documents).set({ pages: f.pages, kind: f.kind }).where(eq(schema.documents.id, id)),
    );
  }
  return product;
}

/**
 * Board F3: five of eve's proposals on PA-200's draft, read from the price list and the spec sheet: the rule accepted,
 * the formula refused, three to decide, one of them on a depth the two documents disagree about.
 */
export async function seedAiReview(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  const product = await seedSources(db, ctx, team);
  const documents = await documentsService.list(db, ctx, { productId: product.id });
  const pages: Record<string, [page: number, text: string][]> = {
    "listino_2027.pdf": [
      [8, "Prezzo base a metro quadro, arrotondato a 1 €."],
      [12, "La struttura comprende larghezza, profondità e montante. Profondità fino a 4.000 mm."],
      [
        14,
        "…le strutture con luce superiore a 4,5 m richiedono un montante intermedio posizionato in mezzeria, fornito di serie…",
      ],
      [30, "Colori struttura: RAL 9010 bianco, RAL 7016 antracite."],
    ],
    "scheda_PA200.pdf": [[3, "Profondità massima 3.500 mm."]],
  };
  const at = (name: string, page: number, quote: string) => {
    const document = documents.find((d) => d.name === name);
    return { documentId: document?.id, position: pages[name]?.findIndex(([p]) => p === page), quote };
  };
  for (const d of documents) {
    const read = pages[d.name];
    if (!read) continue;
    await documentsService.setConversion(db, ctx, d.id, {
      status: "ready",
      markdownPathname: `${documentPrefix(ctx.organizationId)}board/${d.name}.md`,
      pages: d.pages,
      passages: read.map(([page, text], position) => ({ position, page, heading: null, text })),
    });
  }
  const has = new Set((await modelService.getDraft(db, ctx, product.id)).document.model.attributes.map((a) => a.id));
  for (const attribute of [
    { id: "larghezza", label: "Larghezza", type: "quantity", unit: "mm", min: 1000, max: 7000 },
    { id: "profondita", label: "Profondità", type: "quantity", unit: "mm", min: 1000, max: 5000 },
    { id: "montante", label: "Montante", type: "boolean" },
  ])
    if (!has.has(attribute.id))
      await modelService.applyCommand(db, ctx, product.id, { type: "attribute.add", attribute });
  const listino = "listino_2027.pdf";
  const ref = (id: string) => ({ k: "ref", id });
  const lit = (v: number | boolean) => ({ k: "lit", v });
  const { saved, refused } = await eveProposalsService.propose(db, { ...ctx, channel: "eve" }, product.id, {
    proposals: [
      {
        title: "Struttura",
        command: { type: "module.add", module: { id: "struttura", label: "Struttura" } },
        sources: [at(listino, 12, "La struttura comprende larghezza, profondità e montante")],
        confidence: "high",
      },
      {
        title: "R-07 montante centrale",
        command: {
          type: "rule.add",
          rule: {
            id: "r_07_montante",
            when: { k: "cmp", op: ">", a: ref("larghezza"), b: lit(4500) },
            actions: [{ do: "require", attr: "montante", values: [true] }],
            message: "Oltre 4,5 m serve il montante",
          },
        },
        sources: [at(listino, 14, "4,5 m richiedono un montante intermedio")],
        confidence: "high",
      },
      {
        title: "C-02 profondità max",
        command: {
          type: "constraint.add",
          constraint: {
            id: "c_02_profondita",
            severity: "hard",
            expr: { k: "cmp", op: "<=", a: ref("profondita"), b: lit(4000) },
            message: "Profondità fino a 4 m",
          },
        },
        sources: [
          at(listino, 12, "Profondità fino a 4.000 mm"),
          at("scheda_PA200.pdf", 3, "Profondità massima 3.500 mm"),
        ],
        confidence: "low",
        conflict: true,
      },
      {
        title: "Colore struttura",
        command: {
          type: "attribute.add",
          attribute: {
            id: "colore_struttura",
            label: "Colore struttura",
            type: "enum",
            options: [
              { id: "ral_9010", label: "RAL 9010" },
              { id: "ral_7016", label: "RAL 7016" },
            ],
          },
        },
        sources: [at(listino, 30, "RAL 9010 bianco, RAL 7016 antracite")],
        confidence: "high",
      },
      {
        title: "Prezzo base",
        command: {
          type: "formula.add",
          formula: {
            id: "prezzo_base",
            expr: { k: "arith", op: "*", a: ref("larghezza"), b: ref("profondita") },
          },
        },
        sources: [at(listino, 8, "Prezzo base a metro quadro")],
        confidence: "medium",
      },
    ],
  });
  if (refused.length) throw new Error(`F3: ${JSON.stringify(refused)}`);
  await eveProposalsService.accept(db, ctx, saved[1]?.id ?? "");
  await eveProposalsService.reject(db, ctx, saved[4]?.id ?? "");
  return product;
}

/** Board F4: the two questions PA-200's documents leave open, over the draft of board F3. */
export async function seedQuestions(db: Db, ctx: ServiceContext, team: Record<string, string>) {
  const product = await seedAiReview(db, ctx, team);
  await eveProposalsService.propose(db, { ...ctx, channel: "eve" }, product.id, {
    questions: [
      {
        question: "La profondità massima è 3.500 o 4.000 mm?",
        context: "Il listino (p. 12) dice 4.000, la scheda (p. 3) 3.500.",
        options: ["3.500 mm", "4.000 mm", "Dipende dal modello"],
      },
      {
        question: "Il montante centrale si può togliere su richiesta?",
        context: "Nessun documento lo dice.",
        options: ["Sì, con supplemento", "No, mai"],
      },
    ],
  });
  return product;
}

/** Board F12: an interview on PA-200 under way, on its second topic. */
export async function seedInterview(db: Db, ctx: ServiceContext, productId: string) {
  const eve: ServiceContext = { ...ctx, channel: "eve" };
  const ask = (topic: string, question: string) =>
    eveProposalsService.propose(db, eve, productId, { questions: [{ topic, question }] }, "interview");
  const { asked } = await ask(
    "structure",
    "Partiamo dalla struttura. Quali larghezze producete per la PA-200, e c’è un limite oltre il quale cambia qualcosa?",
  );
  await eveProposalsService.answer(
    db,
    ctx,
    asked[0] ?? "",
    "Facciamo 3, 4 e 5 metri. Sopra i 4 e mezzo mettiamo sempre un montante in mezzo.",
  );
  await ask("components", "Il montante si paga a parte o è incluso?");
}

/** Board E5: PB-300 with a Rule no test sets off, and the two tests eve proposes for it. */
export async function seedProposedTests(db: Db, ctx: ServiceContext) {
  await seedCatalog(db, ctx);
  const product = (await modelService.listProductSummaries(db, ctx)).find((p) => p.key === "pb_300");
  if (!product) throw new Error("PB-300 is not in the catalogue");
  for (const command of [
    { type: "attribute.add", attribute: { id: "sensore_pioggia", label: "Sensore pioggia", type: "boolean" } },
    { type: "attribute.add", attribute: { id: "con_motore", label: "Motore", type: "boolean" } },
    {
      type: "rule.add",
      rule: {
        id: "r_14_sensore",
        label: "R-14 sensore pioggia",
        when: { k: "cmp", op: "==", a: { k: "ref", id: "sensore_pioggia" }, b: { k: "lit", v: true } },
        actions: [{ do: "require", attr: "con_motore", values: [true] }],
        message: "Il sensore pioggia richiede il motore",
      },
    },
  ])
    await modelService.applyCommand(db, ctx, product.id, command);
  const sources = [{ elementId: "r_14_sensore" }];
  const { refused } = await eveTestsService.propose(db, { ...ctx, channel: "eve" }, product.id, {
    tests: [
      {
        test: {
          name: "R-14 sensore pioggia richiede motore",
          selections: { sensore_pioggia: true, con_motore: false },
          expectation: { status: "invalid" },
        },
        sources,
      },
      {
        test: {
          name: "R-14 il sensore porta il motore",
          selections: { sensore_pioggia: true },
          expectation: { values: { con_motore: true } },
        },
        sources,
      },
    ],
  });
  if (refused.length) throw new Error(`E5: ${JSON.stringify(refused)}`);
  return product;
}
