import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import pg from "pg";
import * as schema from "./schema/index.ts";

/** Any Drizzle Postgres database on this schema: node-postgres in the app, PGlite in tests. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * One pool per process, connected as the APPLICATION role (NOSUPERUSER NOBYPASSRLS), never the owner.
 * Neon: use the pooled connection string of the EU project (ADR 0006).
 */
export function createDb(url: string | undefined): Db {
  if (!url) throw new Error("DATABASE_URL is not set");
  return drizzle(new pg.Pool({ connectionString: url }), { schema });
}

/** The tenant is the Better Auth organization (ADR 0005). */
export type TenantContext = {
  organizationId: string;
  /** An operator's read-only support access (board P19): Postgres refuses every write in the transaction. */
  readOnly?: boolean;
};

/**
 * Every query on tenant data goes through here. It opens a transaction and sets the tenant with
 * set_config(..., true), local to THIS transaction, so a pooled connection never carries one
 * request's organization into the next. Outside withTenant, row-level security returns zero rows.
 */
export async function withTenant<T>(db: Db, ctx: TenantContext, fn: (tx: Tx) => Promise<T>): Promise<T> {
  if (!ctx.organizationId) throw new Error("withTenant: organizationId is required");
  return db.transaction(async (tx) => {
    if (ctx.readOnly) await tx.execute(sql`set transaction read only`);
    await tx.execute(sql`select set_config('app.organization', ${ctx.organizationId}, true)`);
    return fn(tx);
  });
}
