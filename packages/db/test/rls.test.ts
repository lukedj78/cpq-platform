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

describe("instants", () => {
  it("stores every timestamp with its time zone", async () => {
    const pg = await database();
    await pg.exec("reset role");
    const naive = await pg.query<{ table_name: string; column_name: string }>(
      "select table_name, column_name from information_schema.columns where table_schema = 'public' and data_type = 'timestamp without time zone'",
    );
    expect(naive.rows).toEqual([]);
  });
});
