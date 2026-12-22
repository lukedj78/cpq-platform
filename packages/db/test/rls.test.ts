// Row-level security on PGlite (in-process Postgres with pgvector). PGlite runs as a superuser,
// which ignores RLS, so each test switches to the application role first.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { describe, expect, it } from "vitest";

const migrations = join(import.meta.dirname, "..", "migrations");

async function database() {
  const pg = new PGlite({ extensions: { vector } });
  for (const f of readdirSync(migrations)
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    await pg.exec(readFileSync(join(migrations, f), "utf8"));
  }
  await pg.exec(
    `insert into workspaces (id, organization_id, name) values ('w1','org-a','Pergole'), ('w2','org-b','Segreto B');`,
  );
  await pg.exec("set role app_rls");
  return pg;
}

describe("row-level security on tenant tables", () => {
  it("returns nothing without app.organization", async () => {
    const pg = await database();
    expect((await pg.query("select * from workspaces")).rows).toHaveLength(0);
  });

  it("returns only the organization in app.organization", async () => {
    const pg = await database();
    const rows = await pg.transaction(async (tx) => {
      await tx.query("select set_config('app.organization', 'org-a', true)");
      return (await tx.query<{ name: string }>("select name from workspaces")).rows;
    });
    expect(rows.map((r) => r.name)).toEqual(["Pergole"]);
  });

  it("cannot change another tenant's rows, nor move a row to it", async () => {
    const pg = await database();
    const result = await pg.transaction(async (tx) => {
      await tx.query("select set_config('app.organization', 'org-a', true)");
      const updated = await tx.query("update workspaces set name = 'x' where id = 'w2'");
      const deleted = await tx.query("delete from workspaces where id = 'w2'");
      return { updated: updated.affectedRows, deleted: deleted.affectedRows };
    });
    expect(result).toEqual({ updated: 0, deleted: 0 });
    await expect(
      pg.transaction(async (tx) => {
        await tx.query("select set_config('app.organization', 'org-a', true)");
        await tx.query("update workspaces set organization_id = 'org-b' where id = 'w1'");
      }),
    ).rejects.toThrow(/row-level security/);
  });

  it("refuses a row for another tenant", async () => {
    const pg = await database();
    await expect(
      pg.transaction(async (tx) => {
        await tx.query("select set_config('app.organization', 'org-a', true)");
        await tx.query("insert into workspaces (organization_id, name) values ('org-b','forged')");
      }),
    ).rejects.toThrow(/row-level security/);
  });

  it("does not leak the tenant setting outside its transaction", async () => {
    const pg = await database();
    await pg.transaction(async (tx) => {
      await tx.query("select set_config('app.organization', 'org-a', true)");
    });
    expect((await pg.query("select * from workspaces")).rows).toHaveLength(0);
  });
});

describe("every tenant table (F2.3.4)", () => {
  // Better Auth's own tables carry organization ids too, but they are read only by the auth layer,
  // which resolves the organization itself: listed here so a new one is a deliberate choice.
  const AUTH_TABLES = ["invitation", "member"];

  it("has row-level security enabled, forced, and a policy on app.organization", async () => {
    const pg = await database();
    await pg.exec("reset role");
    const tables = await pg.query<{ table_name: string; enabled: boolean; forced: boolean; policies: string | null }>(
      `select c.table_name,
              k.relrowsecurity as enabled,
              k.relforcerowsecurity as forced,
              (select string_agg(coalesce(p.qual, '') || ' ' || coalesce(p.with_check, ''), ' | ')
                 from pg_policies p where p.schemaname = 'public' and p.tablename = c.table_name) as policies
         from information_schema.columns c
         join pg_class k on k.relname = c.table_name and k.relkind = 'r'
         join pg_namespace n on n.oid = k.relnamespace and n.nspname = 'public'
        where c.table_schema = 'public' and c.column_name = 'organization_id'
        order by c.table_name`,
    );
    const tenant = tables.rows.filter((t) => !AUTH_TABLES.includes(t.table_name));
    expect(tenant.length).toBeGreaterThan(10);
    const unsafe = tenant
      .filter((t) => !t.enabled || !t.forced || !t.policies?.includes("app.organization"))
      .map((t) => t.table_name);
    expect(unsafe).toEqual([]);
  });
});

describe("instants", () => {
  it("lets the application change only the quantity of a quote position", async () => {
    const pg = await database();
    const can = async (column: string) =>
      (
        await pg.query<{ ok: boolean }>(
          `select has_column_privilege('app_rls', 'quote_positions', '${column}', 'UPDATE') as ok`,
        )
      ).rows[0]?.ok;
    expect(await can("quantity")).toBe(true);
    for (const column of ["gross", "selections", "breakdown", "price_date", "number", "quote_id"]) {
      expect(await can(column)).toBe(false);
    }
    const table = await pg.query<{ ok: boolean }>(
      "select has_table_privilege('app_rls', 'quote_extras', 'UPDATE') as ok",
    );
    expect(table.rows[0]?.ok).toBe(false);
  });

  it("stores every timestamp with its time zone", async () => {
    const pg = await database();
    await pg.exec("reset role");
    const naive = await pg.query<{ table_name: string; column_name: string }>(
      "select table_name, column_name from information_schema.columns where table_schema = 'public' and data_type = 'timestamp without time zone'",
    );
    expect(naive.rows).toEqual([]);
  });
});
