import "server-only";
import { query } from "./db";

export const SUPPORT_TOPICS = {
  question: "A question about RiadPass",
  billing: "Plans and payment",
  access: "See a copy of my data",
  correction: "Correct my data",
  deletion: "Delete my data or account",
  emails: "Stop emails from RiadPass",
  other: "Something else",
} as const;

export type SupportTopic = keyof typeof SUPPORT_TOPICS;

export function isSupportTopic(value: unknown): value is SupportTopic {
  return typeof value === "string" && value in SUPPORT_TOPICS;
}

export type SupportRequest = {
  id: string;
  topic: SupportTopic;
  name: string;
  email: string;
  message: string;
  status: "open" | "done";
  createdAt: Date;
  handledAt: Date | null;
  organizationId: string | null;
  organizationName: string | null;
  plan: string | null;
};

export async function createSupportRequest(input: { topic: SupportTopic; name: string; email: string; message: string; userId: string | null }): Promise<string> {
  const [row] = await query(
    (sql) => sql<{ id: string }[]>`select create_support_request(${input.topic}, ${input.name}, ${input.email}, ${input.message}, ${input.userId}) as id`,
  );
  return row.id;
}

export async function listSupportRequests(): Promise<SupportRequest[]> {
  const rows = await query(
    (sql) => sql<{ id: string; topic: SupportTopic; name: string; email: string; message: string; status: "open" | "done"; created_at: Date; handled_at: Date | null; organization_id: string | null; organization_name: string | null; plan: string | null }[]>`
      select * from admin_list_support_requests()`,
  );
  return rows.map((r) => ({
    id: r.id,
    topic: r.topic,
    name: r.name,
    email: r.email,
    message: r.message,
    status: r.status,
    createdAt: r.created_at,
    handledAt: r.handled_at,
    organizationId: r.organization_id,
    organizationName: r.organization_name,
    plan: r.plan,
  }));
}

export async function setSupportRequestDone(adminEmail: string, id: string, done: boolean): Promise<boolean> {
  const [row] = await query((sql) => sql<{ ok: boolean }[]>`select admin_set_support_request(${adminEmail}, ${id}, ${done}) as ok`);
  return row.ok;
}

export type DeleteResult = "deleted" | "confirm" | "not_manager" | "missing";

export async function deleteOwnAccount(userId: string, confirm: string): Promise<DeleteResult> {
  const [row] = await query((sql) => sql<{ result: DeleteResult }[]>`select delete_own_account(${userId}, ${confirm}) as result`);
  return row.result;
}

export async function maybePurgeExpiredData(): Promise<void> {
  try {
    const [gate] = await query((sql) => sql<{ ok: boolean }[]>`select hit_rate_limit(${"retention:purge"}, 1, ${60 * 60 * 6}) as ok`);
    if (gate.ok) await query((sql) => sql`select * from purge_expired_guest_data()`);
  } catch (error) {
    console.error("retention purge failed", error);
  }
}

export async function openSupportRequestCount(): Promise<number> {
  return (await listSupportRequests()).filter((r) => r.status === "open").length;
}
