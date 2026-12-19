// Shared test harness: a real Postgres (PGlite) with every migration, connected as the application role.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { type Db, schema } from "@cpq-platform/db";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { drizzle } from "drizzle-orm/pglite";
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
