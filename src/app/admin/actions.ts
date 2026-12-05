"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { resetPasswordAsAdmin, updateOrganization } from "@/lib/admin";
import { PLAN_CODES } from "@/lib/plans";
import { setSupportRequestDone } from "@/lib/privacy";
import { redirect } from "next/navigation";

export type AdminState = { ok?: string; error?: string; password?: string };

const day = z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]);
const endOfDay = (v: string) => (v ? new Date(`${v}T23:59:59+01:00`) : null);

export async function updateOrganizationAction(_prev: AdminState, form: FormData): Promise<AdminState> {
  const admin = await requireAdmin();
  const parsed = z
    .object({
      id: z.string().uuid(),
      plan: z.enum(PLAN_CODES),
      trialEndsAt: day,
      paidUntil: day,
      suspended: z.enum(["on"]).optional(),
      reason: z.string().trim().max(200),
    })
    .safeParse({ ...Object.fromEntries(form), suspended: form.get("suspended") ?? undefined });
  if (!parsed.success) return { error: "Check the plan and dates." };
  const v = parsed.data;
  if (v.suspended && !v.reason) return { error: "Add a reason for the suspension." };
  const ok = await updateOrganization(admin.email, v.id, {
    plan: v.plan,
    trialEndsAt: endOfDay(v.trialEndsAt),
    paidUntil: endOfDay(v.paidUntil),
    suspended: !!v.suspended,
    reason: v.reason,
  });
  revalidatePath("/admin", "layout");
  return ok ? { ok: "Saved" } : { error: "This account no longer exists." };
}

export async function adminResetPasswordAction(_prev: AdminState, form: FormData): Promise<AdminState> {
  const admin = await requireAdmin();
  const id = z.string().uuid().safeParse(form.get("id"));
  if (!id.success) return { error: "Unknown person." };
  const password = await resetPasswordAsAdmin(admin.email, id.data);
  return password ? { ok: "Reset", password } : { error: "This person no longer exists." };
}

export async function setRequestDoneAction(form: FormData) {
  const admin = await requireAdmin();
  const id = z.string().uuid().safeParse(form.get("id"));
  if (id.success) await setSupportRequestDone(admin.email, id.data, form.get("done") === "1");
  redirect("/admin/requests");
}
