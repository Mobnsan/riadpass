import { config } from "dotenv";
import { runTransaction } from "./db-client";

config({ path: [".env.local", ".env"], quiet: true });

async function main() {
  const url = process.env.MIGRATION_DATABASE_URL;
  const password = process.env.APP_DB_PASSWORD;
  if (!url) throw new Error("MIGRATION_DATABASE_URL is not set");
  if (!password || password.length < 24) throw new Error("APP_DB_PASSWORD must be set to at least 24 characters");
  const literal = `'${password.replace(/'/g, "''")}'`;
  const [[{ exists, db }]] = await runTransaction<{ exists: boolean; db: string }>(url, [
    { text: "select exists(select 1 from pg_roles where rolname = 'riadpass_app') as exists, current_database() as db" },
  ]);
  await runTransaction(url, [
    { text: `${exists ? "alter" : "create"} role riadpass_app with login nobypassrls password ${literal}` },
    { text: `grant connect on database "${db.replace(/"/g, '""')}" to riadpass_app` },
  ]);
  console.log(exists ? "updated role riadpass_app" : "created role riadpass_app");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
