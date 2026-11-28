import { config } from "dotenv";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { runTransaction, splitSql } from "./db-client";

config({ path: [".env.local", ".env"], quiet: true });

async function main() {
  const url = process.env.MIGRATION_DATABASE_URL;
  if (!url) throw new Error("MIGRATION_DATABASE_URL is not set");
  await runTransaction(url, [{ text: "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())" }]);
  const [rows] = await runTransaction<{ name: string }>(url, [{ text: "select name from schema_migrations" }]);
  const applied = new Set(rows.map((r) => r.name));
  const dir = join(process.cwd(), "db", "migrations");
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files) {
    if (applied.has(file)) continue;
    const statements = splitSql(readFileSync(join(dir, file), "utf8"));
    await runTransaction(url, [
      ...statements.map((text) => ({ text })),
      { text: "insert into schema_migrations (name) values ($1)", params: [file] },
    ]);
    console.log(`applied ${file} (${statements.length} statements)`);
  }
  console.log("migrations up to date");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
