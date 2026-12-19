// Applies migrations/*.sql in order as the OWNER (OWNER_DATABASE_URL). Idempotent statements only;
// applied files are recorded in public.__migrations.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const url = process.env.OWNER_DATABASE_URL;
if (!url) throw new Error("OWNER_DATABASE_URL is not set");
const dir = join(import.meta.dirname, "..", "migrations");
const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await client.query(
    "create table if not exists __migrations (name text primary key, applied_at timestamptz not null default now())",
  );
  const done = new Set((await client.query("select name from __migrations")).rows.map((r) => r.name));
  for (const f of readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    if (done.has(f)) continue;
    await client.query("begin");
    await client.query(readFileSync(join(dir, f), "utf8"));
    await client.query("insert into __migrations (name) values ($1)", [f]);
    await client.query("commit");
    console.log(`applied ${f}`);
  }
} catch (e) {
  await client.query("rollback").catch(() => {});
  throw e;
} finally {
  await client.end();
}
