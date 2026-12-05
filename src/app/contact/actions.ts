"use server";

import { z } from "zod";
import { currentUser, rateLimit } from "@/lib/auth";
import { createSupportRequest, SUPPORT_TOPICS, type SupportTopic } from "@/lib/privacy";
import { clientIp } from "@/lib/request";

export type ContactState = { fields?: Record<string, string>; error?: string; sent?: string };

const schema = z.object({
  topic: z.enum(Object.keys(SUPPORT_TOPICS) as [SupportTopic, ...SupportTopic[]], { message: "Choose a topic" }),
  name: z.string().trim().min(2, "Enter your name").max(120),
  email: z.string().trim().toLowerCase().email("Enter an email we can answer").max(200),
  message: z.string().trim().min(10, "Tell us a little more (10 characters or more)").max(4000, "Keep it under 4000 characters"),
});

export async function contactAction(_prev: ContactState, form: FormData): Promise<ContactState> {
  if (String(form.get("website") ?? "")) return { sent: "ok" };
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) fields[String(issue.path[0])] ??= issue.message;
    return { fields };
  }
  if (!(await rateLimit(`contact:ip:${await clientIp()}`, 5, 60 * 60))) return { error: "Too many messages from this connection. Try again in an hour." };
  const user = await currentUser();
  const id = await createSupportRequest({ ...parsed.data, userId: user?.userId ?? null });
  return { sent: id.slice(0, 8).toUpperCase() };
}
