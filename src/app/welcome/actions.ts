"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { looksLikePhone } from "@/lib/phone";
import { createOrganization } from "@/lib/accounts";
import { needsEmailVerification, requireUser, updateSession } from "@/lib/auth";
import { PLAN_CODES } from "@/lib/plans";

export type WelcomeState = { fields?: Record<string, string>; error?: string };

const schema = z.object({
  organizationName: z.string().trim().min(2, "Enter your business name").max(120),
  name: z.string().trim().min(2, "Enter the property name").max(120),
  city: z.string().trim().min(2, "Enter the city").max(80),
  address: z.string().trim().max(200),
  phone: z.string().trim().max(40).refine(looksLikePhone, "Enter a valid phone number"),
  plan: z.enum(PLAN_CODES, { message: "Choose a plan" }),
});

export async function welcomeAction(_prev: WelcomeState, form: FormData): Promise<WelcomeState> {
  const user = await requireUser();
  if (await needsEmailVerification(user)) redirect("/verify-email");
  if (user.orgId) redirect("/app");
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) fields[String(issue.path[0])] ??= issue.message;
    return { fields };
  }
  const created = await createOrganization(user.userId, parsed.data);
  if (!created) redirect("/app");
  await updateSession({ userId: user.userId, orgId: created.organizationId, propertyId: created.propertyId, role: "manager", name: user.name });
  redirect("/app?welcome=1");
}
