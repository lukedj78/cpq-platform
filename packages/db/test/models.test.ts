// Product model tables (Fetta A): tenant isolation, immutable versions, tenant-bound foreign keys.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite, type Transaction } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { describe, expect, it } from "vitest";

const migrations = join(import.meta.dirname, "..", "migrations");

async function database() {
  const pg = new PGlite({ extensions: { vector } });
  for (const f of readdirSync(migrations)
    .filter((f) => f.endsWith(".sql"))
    .sort())
    await pg.exec(readFileSync(join(migrations, f), "utf8"));
  await pg.exec(`
    insert into configurators (id, organization_id, name, created_by) values
      ('c-a', 'org-a', 'Porte', 'u1'), ('c-b', 'org-b', 'Porte', 'u2');
    insert into products (id, organization_id, configurator_id, key, name, created_by) values
      ('p-a', 'org-a', 'c-a', 'porta', 'Porta', 'u1'), ('p-b', 'org-b', 'c-b', 'porta', 'Porta B', 'u2');
    insert into model_versions (id, organization_id, product_id, number, document, document_sha256, approved_by, published_by)
      values ('v-a', 'org-a', 'p-a', 1, '{}', 'x', 'u1', 'u1'), ('v-b', 'org-b', 'p-b', 1, '{}', 'y', 'u2', 'u2');
  `);
  await pg.exec("set role app_rls");
  return pg;
}

const as = <T>(pg: PGlite, org: string, fn: (tx: Transaction) => Promise<T>) =>
  pg.transaction(async (tx) => {
    await tx.query("select set_config('app.organization', $1, true)", [org]);
    return fn(tx);
  });

describe("product model tables", () => {
  it("every table with organization_id has row-level security forced", async () => {
    const pg = await database();
    await pg.exec("reset role");
    const rows = await pg.query<{ relname: string; relrowsecurity: boolean; relforcerowsecurity: boolean }>(`
      select c.relname, c.relrowsecurity, c.relforcerowsecurity from pg_class c
      join information_schema.columns k on k.table_name = c.relname and k.column_name = 'organization_id'
      where k.table_schema = 'public' and c.relkind = 'r'
        and c.relname not in ('member', 'invitation', 'session')`); // auth tables: outside RLS, see 0002
    expect(rows.rows.length).toBeGreaterThanOrEqual(6);
    for (const r of rows.rows)
      expect([r.relname, r.relrowsecurity, r.relforcerowsecurity]).toEqual([r.relname, true, true]);
  });

  it("a tenant sees only its products and versions", async () => {
    const pg = await database();
    const names = await as(
      pg,
      "org-a",
      async (tx) => (await tx.query<{ name: string }>("select name from products")).rows,
    );
    expect(names.map((r) => r.name)).toEqual(["Porta"]);
    const versions = await as(pg, "org-a", async (tx) => (await tx.query("select id from model_versions")).rows);
    expect(versions).toEqual([{ id: "v-a" }]);
  });

  it("published versions cannot be changed or deleted by the application", async () => {
    const pg = await database();
    await expect(
      as(pg, "org-a", (tx) => tx.query("update model_versions set note = 'x' where id = 'v-a'")),
    ).rejects.toThrow(/permission denied/);
    await expect(as(pg, "org-a", (tx) => tx.query("delete from model_versions where id = 'v-a'"))).rejects.toThrow(
      /permission denied/,
    );
  });

  it("a draft cannot point at another tenant's product or version", async () => {
    const pg = await database();
    const draft = (product: string, version: string | null) =>
      as(pg, "org-a", (tx) =>
        tx.query(
          "insert into model_drafts (organization_id, product_id, number, base_version_id, base_document, document, updated_by) values ('org-a', $1, 1, $2, '{}', '{}', 'u1')",
          [product, version],
        ),
      );
    await expect(draft("p-b", null)).rejects.toThrow(/foreign key/);
    await expect(draft("p-a", "v-b")).rejects.toThrow(/foreign key/);
    await expect(draft("p-a", "v-a")).resolves.toBeTruthy();
  });

  it("a product cannot go into another tenant's configurator", async () => {
    const pg = await database();
    const product = (configurator: string) =>
      as(pg, "org-a", (tx) =>
        tx.query(
          "insert into products (organization_id, configurator_id, key, name, created_by) values ('org-a', $1, 'tenda', 'Tenda', 'u1')",
          [configurator],
        ),
      );
    await expect(product("c-b")).rejects.toThrow(/foreign key/);
    await expect(product("c-a")).resolves.toBeTruthy();
  });

  it("one open draft per product", async () => {
    const pg = await database();
    const insert = (n: number) =>
      as(pg, "org-a", (tx) =>
        tx.query(
          "insert into model_drafts (organization_id, product_id, number, base_document, document, updated_by) values ('org-a', 'p-a', $1, '{}', '{}', 'u1')",
          [n],
        ),
      );
    await insert(1);
    await expect(insert(2)).rejects.toThrow(/model_drafts_one_per_product/);
  });

  it("draft numbers are unique within a workspace", async () => {
    const pg = await database();
    const insert = (product: string) =>
      as(pg, "org-a", (tx) =>
        tx.query(
          "insert into model_drafts (organization_id, product_id, number, base_document, document, updated_by) values ('org-a', $1, 7, '{}', '{}', 'u1')",
          [product],
        ),
      );
    await as(pg, "org-a", (tx) =>
      tx.query(
        "insert into products (id, organization_id, configurator_id, key, name, created_by) values ('p-a2', 'org-a', 'c-a', 'tenda', 'Tenda', 'u1')",
      ),
    );
    await insert("p-a");
    await expect(insert("p-a2")).rejects.toThrow(/model_drafts_org_number_uq/);
  });
});
