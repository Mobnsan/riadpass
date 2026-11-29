import "server-only";
import { env } from "cloudflare:workers";
import postgres from "postgres";

type Sql = postgres.Sql<Record<string, never>>;
export type Tx = postgres.TransactionSql<Record<string, never>>;

function connectionString(): string {
  const hyperdrive = (env as { HYPERDRIVE?: { connectionString?: string } }).HYPERDRIVE;
  if (hyperdrive?.connectionString) return hyperdrive.connectionString;
  const url = process.env.APP_DATABASE_URL;
  if (!url) throw new Error("No database configured: bind HYPERDRIVE or set APP_DATABASE_URL");
  return url;
}

export async function query<T>(fn: (sql: Sql) => Promise<T>): Promise<T> {
  const sql = postgres(connectionString(), { max: 1, idle_timeout: 5, onnotice: () => {} }) as Sql;
  try {
    return await fn(sql);
  } finally {
    await sql.end({ timeout: 2 }).catch(() => undefined);
  }
}

export async function withProperty<T>(propertyId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return query(
    async (sql) =>
      (await sql.begin(async (tx) => {
        await tx`select set_config('app.property_id', ${propertyId}, true)`;
        return fn(tx);
      })) as T,
  );
}

export async function withOrg<T>(orgId: string, fn: (tx: Tx) => Promise<T>, propertyId?: string): Promise<T> {
  return query(
    async (sql) =>
      (await sql.begin(async (tx) => {
        await tx`select set_config('app.org_id', ${orgId}, true), set_config('app.property_id', ${propertyId ?? ""}, true)`;
        return fn(tx);
      })) as T,
  );
}
