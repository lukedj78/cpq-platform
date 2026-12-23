// Shared test harness: a real Postgres (PGlite) with every migration, connected as the application role.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { type Db, schema } from "@cpq-platform/db";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { drizzle } from "drizzle-orm/pglite";
import { configuratorService } from "../src/configurators.ts";
import { type ServiceContext, ServiceError } from "../src/context.ts";

const migrations = join(import.meta.dirname, "..", "..", "db", "migrations");

export async function setup(): Promise<Db> {
  const pg = new PGlite({ extensions: { vector } });
  for (const f of readdirSync(migrations)
    .filter((f) => f.endsWith(".sql"))
    .sort())
    await pg.exec(readFileSync(join(migrations, f), "utf8"));
  await pg.exec("set role app_rls");
  return drizzle(pg, { schema }) as unknown as Db;
}

export const ctx = (userId: string, role: ServiceContext["role"], organizationId = "org-a"): ServiceContext => ({
  organizationId,
  userId,
  role,
  channel: "ui",
});
export const modeler = ctx("u-modeler", "modeler");
export const owner = ctx("u-owner", "owner");
export const sales = ctx("u-sales", "sales");

export const code = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e) => (e instanceof ServiceError ? e.code : String(e)),
  );

/** The configurator a test's products go into: one per sector (null: from scratch), made on first use. */
export async function line(db: Db, sector: string | null = null, who: ServiceContext = owner): Promise<string> {
  const name = sector ?? "Prodotti";
  const found = (await configuratorService.list(db, who)).find((c) => c.name === name);
  return found ? found.id : (await configuratorService.create(db, who, { name, sector })).id;
}

/** Organizations by id (and name): for tests outside this package, which do not reach the schema. */
export async function organizations(db: Db, ...ids: string[]) {
  await db.insert(schema.organization).values(ids.map((id) => ({ id, name: id, slug: id, createdAt: new Date() })));
}
