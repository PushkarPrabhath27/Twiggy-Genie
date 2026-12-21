import { readdir, readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const directory = resolve(root, "apps/server/db/migrations");
const client = new pg.Client({ connectionString: process.env.DATABASE_URL ?? "postgres://twiggy:twiggy_local_only@localhost:5432/twiggy_genie" });
await client.connect();
try {
  await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const files = (await readdir(directory)).filter((name) => /^\d+_[a-z0-9_]+\.sql$/.test(name)).sort();
  for (const name of files) {
    const existing = await client.query("SELECT 1 FROM schema_migrations WHERE name=$1", [name]);
    if (existing.rowCount) continue;
    await client.query("BEGIN");
    try {
      await client.query(await readFile(resolve(directory, name), "utf8"));
      await client.query("INSERT INTO schema_migrations(name) VALUES($1)", [name]);
      await client.query("COMMIT");
      process.stdout.write(`applied ${name}\n`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }
} finally { await client.end(); }
