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

describe("platform-managed tenant tables (0035)", () => {
  async function withTenants() {
    const pg = await database();
    await pg.exec("reset role");
    await pg.exec(
      `insert into "organization" (id, name, slug, created_at) values ('org-a','A','a',now()), ('org-b','B','b',now());`,
    );
    await pg.exec("set role app_rls");
    return pg;
  }

  for (const table of ["tenant_profiles", "organization_capabilities"]) {
    it(`${table}: the console writes outside any tenant; a tenant reads only its own row and writes none`, async () => {
      const pg = await withTenants();
      const insert =
        table === "tenant_profiles"
          ? (org: string) =>
              `insert into tenant_profiles (organization_id, plan, updated_by) values ('${org}','professional','op')`
          : (org: string) =>
              `insert into organization_capabilities (organization_id, capability, enabled, updated_by) values ('${org}','eve',false,'op')`;
      await pg.exec(`${insert("org-a")}; ${insert("org-b")};`);
      expect((await pg.query(`select * from ${table}`)).rows).toHaveLength(2);

      const seen = await pg.transaction(async (tx) => {
        await tx.query("select set_config('app.organization', 'org-a', true)");
        return (await tx.query<{ organization_id: string }>(`select organization_id from ${table}`)).rows;
      });
      expect(seen.map((r) => r.organization_id)).toEqual(["org-a"]);

      await expect(
        pg.transaction(async (tx) => {
          await tx.query("select set_config('app.organization', 'org-a', true)");
          await tx.query(`update ${table} set updated_by = 'me' where organization_id = 'org-a'`);
        }),
      ).rejects.toThrow(/row-level security/);
      await expect(pg.exec(`delete from ${table}`)).rejects.toThrow(/permission denied/);
    });
  }

  it("refuses an unknown plan or status, and a trial without its end", async () => {
    const pg = await withTenants();
    await expect(
      pg.exec("insert into tenant_profiles (organization_id, plan, updated_by) values ('org-a','gold','op')"),
    ).rejects.toThrow(/tenant_profiles_plan_ck/);
    await expect(
      pg.exec("insert into tenant_profiles (organization_id, status, updated_by) values ('org-a','trial','op')"),
    ).rejects.toThrow(/tenant_profiles_trial_ck/);
  });

  it("counts each tenant's published products without showing their data", async () => {
    const pg = await withTenants();
    const rows = (
      await pg.query<{ organization_id: string; products: number }>(
        "select organization_id, products::int as products from tenant_usage() order by organization_id",
      )
    ).rows;
    expect(rows).toEqual([
      { organization_id: "org-a", products: 0 },
      { organization_id: "org-b", products: 0 },
    ]);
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

describe("the tables of the last R1 screens (0040)", () => {
  async function withTenants() {
    const pg = await database();
    await pg.exec("reset role");
    await pg.exec(
      `insert into "organization" (id, name, slug, created_at) values ('org-a','A','a',now()), ('org-b','B','b',now());
       insert into organization_slugs (slug, organization_id, changed_by) values ('old-b','org-b','u');`,
    );
    await pg.exec("set role app_rls");
    return pg;
  }
  const inTenant = (pg: PGlite, sql: string) =>
    pg.transaction(async (tx) => {
      await tx.query("select set_config('app.organization', 'org-a', true)");
      return tx.query(sql);
    });

  it("organization_slugs: anyone reads an old address, only its organization writes or frees one", async () => {
    const pg = await withTenants();
    expect((await pg.query("select organization_id from organization_slugs where slug = 'old-b'")).rows).toHaveLength(
      1,
    );
    await inTenant(
      pg,
      "insert into organization_slugs (slug, organization_id, changed_by) values ('old-a','org-a','u')",
    );
    await expect(
      inTenant(pg, "insert into organization_slugs (slug, organization_id, changed_by) values ('x','org-b','u')"),
    ).rejects.toThrow(/row-level security/);
    expect((await inTenant(pg, "delete from organization_slugs where slug = 'old-b'")).affectedRows).toBe(0);
    await expect(inTenant(pg, "update organization_slugs set organization_id = 'org-a'")).rejects.toThrow(
      /permission denied/,
    );
  });

  for (const table of ["model_test_runs", "webhook_delivery_attempts"]) {
    it(`${table} is append-only for the application`, async () => {
      const pg = await withTenants();
      await expect(inTenant(pg, `delete from ${table}`)).rejects.toThrow(/permission denied/);
      await expect(inTenant(pg, `update ${table} set organization_id = 'org-a'`)).rejects.toThrow(/permission denied/);
    });
  }

  it("email_log: the platform reads and writes it outside any tenant, a tenant never sees it", async () => {
    const pg = await withTenants();
    const insert = "insert into email_log (template, recipient, status, touched_organization_id)";
    await pg.exec(`${insert} values ('invitation','a@example.test','sent','org-a')`);
    expect((await pg.query("select id from email_log")).rows).toHaveLength(1);
    expect((await inTenant(pg, "select id from email_log")).rows).toHaveLength(0);
    await expect(inTenant(pg, `${insert} values ('x','b@example.test','sent','org-a')`)).rejects.toThrow(
      /row-level security/,
    );
  });
});
