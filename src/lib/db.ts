import "server-only";
import postgres from "postgres";

type Sql = postgres.Sql<Record<string, never>>;
export type Tx = postgres.TransactionSql<Record<string, never>>;

const globalForDb = globalThis as unknown as { riadpassSql?: Sql };

function createClient(): Sql {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return postgres(url, { max: 10, idle_timeout: 20, onnotice: () => {} }) as Sql;
}

export function sql(): Sql {
  if (!globalForDb.riadpassSql) globalForDb.riadpassSql = createClient();
  return globalForDb.riadpassSql;
}

export async function withProperty<T>(propertyId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return (await sql().begin(async (tx) => {
    await tx`select set_config('app.property_id', ${propertyId}, true)`;
    return fn(tx);
  })) as T;
}
