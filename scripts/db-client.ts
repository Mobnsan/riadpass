import { neon } from "@neondatabase/serverless";
import postgres from "postgres";

export type Query = { text: string; params?: unknown[] };

export function isNeon(url: string): boolean {
  return /\.neon\.tech[:/]/.test(url);
}

export async function runTransaction<T = Record<string, unknown>>(url: string, queries: Query[]): Promise<T[][]> {
  if (isNeon(url)) {
    const sql = neon(url, { fullResults: false });
    return (await sql.transaction(queries.map((q) => sql.query(q.text, q.params ?? [])))) as T[][];
  }
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    return (await sql.begin(async (tx) => {
      const out: T[][] = [];
      for (const q of queries) out.push((await tx.unsafe(q.text, (q.params ?? []) as never[])) as unknown as T[]);
      return out;
    })) as T[][];
  } finally {
    await sql.end();
  }
}

export function splitSql(source: string): string[] {
  const statements: string[] = [];
  let current = "";
  let i = 0;
  let dollarTag: string | null = null;
  let quote: string | null = null;
  while (i < source.length) {
    const ch = source[i];
    if (dollarTag) {
      if (source.startsWith(dollarTag, i)) {
        current += dollarTag;
        i += dollarTag.length;
        dollarTag = null;
        continue;
      }
    } else if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === "'" || ch === '"') {
      quote = ch;
    } else if (ch === "$") {
      const match = /^\$[A-Za-z_]*\$/.exec(source.slice(i));
      if (match) {
        dollarTag = match[0];
        current += dollarTag;
        i += dollarTag.length;
        continue;
      }
    } else if (ch === ";") {
      if (current.trim()) statements.push(current.trim());
      current = "";
      i++;
      continue;
    }
    current += ch;
    i++;
  }
  if (current.trim()) statements.push(current.trim());
  return statements;
}
