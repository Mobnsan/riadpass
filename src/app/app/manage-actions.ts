"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { looksLikePhone } from "@/lib/phone";
import { AMENITIES, PROPERTY_KINDS } from "@/lib/property-setup";
import {
  addProperty,
  addTeamMember,
  choosePlan,
  getPropertySettings,
  removeMember,
  renameOrganization,
  resetMemberPassword,
  setMemberAccess,
  updatePropertySettings,
} from "@/lib/accounts";
import { changePassword, checkPassword, currentLoginIsPersistent, loadUserContext, requireManager, requireStaff, startSession, updateSession } from "@/lib/auth";
import { isWeakPassword, MIN_PASSWORD_LENGTH } from "@/lib/auth-rules";
import { LANGUAGES } from "@/lib/domain";
import { deletePhoto, movePhoto, setCoverPhoto } from "@/lib/photos";
import { PLAN_CODES } from "@/lib/plans";
import { checkEmail, emailProblem } from "@/lib/email-check";
import { translator } from "@/lib/ui-lang";

export type FormState = { ok?: string; error?: string; fields?: Record<string, string> };
export type SecretState = FormState & { password?: string; email?: string; name?: string; suggestion?: string; warned?: string };

const uuid = z.string().uuid();

function fieldErrors(error: z.ZodError, t: (key: string) => string): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) fields[String(issue.path[0])] ??= t(issue.message);
  return fields;
}

export async function switchPropertyAction(form: FormData) {
  const session = await requireStaff();
  const id = uuid.safeParse(form.get("id"));
  if (!id.success) return;
  const ctx = await loadUserContext(session.userId, id.data);
  if (ctx?.propertyId !== id.data) return;
  await updateSession({ userId: session.userId, orgId: session.orgId, propertyId: id.data, role: session.role, name: session.name });
  revalidatePath("/app", "layout");
  redirect(String(form.get("next") ?? "") === "settings" ? `/app/properties/${id.data}` : "/app");
}

const propertySchema = z.object({
  name: z.string().trim().min(2, "Enter the property name").max(120),
  city: z.string().trim().min(2, "Enter the city").max(80),
  address: z.string().trim().max(200),
  phone: z.string().trim().max(40).refine(looksLikePhone, "Enter a valid phone number"),
});

export async function addPropertyAction(_prev: FormState, form: FormData): Promise<FormState> {
  const session = await requireManager();
  const t = translator(session.uiLang);
  const parsed = propertySchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fields: fieldErrors(parsed.error, t) };
  const id = await addProperty(session, parsed.data);
  if (!id) return { error: t("Your plan doesn't allow another property. Choose a bigger plan first.") };
  await updateSession({ userId: session.userId, orgId: session.orgId, propertyId: id, role: session.role, name: session.name });
  revalidatePath("/app", "layout");
  redirect(`/app/properties/${id}?added=1`);
}

const TIME = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

const settingsSchema = propertySchema.extend({
  id: uuid,
  stdnNumber: z.string().trim().max(40),
  languages: z.array(z.enum(LANGUAGES)).min(1, "Keep at least one language"),
  qrHourlyLimit: z.coerce.number().int().min(1, "At least 1").max(500, "At most 500"),
  linkExpiryDays: z.coerce.number().int().min(1, "At least 1 day").max(90, "At most 90 days"),
  kind: z.enum(PROPERTY_KINDS),
  description: z.string().trim().max(1200, "At most 1200 characters"),
  rooms: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.coerce.number().int().min(1, "At least 1").max(1000, "At most 1000").nullable()),
  checkInFrom: z.string().regex(TIME, "Use a time like 14:00").or(z.literal("")),
  checkOutUntil: z.string().regex(TIME, "Use a time like 11:00").or(z.literal("")),
  email: z.string().trim().toLowerCase().max(254).refine((v) => v === "" || z.string().email().safeParse(v).success, "Enter a valid email"),
  website: z
    .string()
    .trim()
    .max(300)
    .transform((v) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v))
    .refine((v) => v === "" || /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(v), "Enter a valid website"),
  whatsapp: z.string().trim().max(40).refine((v) => v === "" || /^\+?[0-9 ().-]{6,}$/.test(v), "Enter a phone number with country code"),
  wifiName: z.string().trim().max(64),
  wifiPassword: z.string().trim().max(64),
  houseRules: z.string().trim().max(1500, "At most 1500 characters"),
  amenities: z.array(z.enum(AMENITIES)),
});

export async function updatePropertyAction(_prev: FormState, form: FormData): Promise<FormState> {
  const session = await requireManager();
  const t = translator(session.uiLang);
  const parsed = settingsSchema.safeParse({ ...Object.fromEntries(form), languages: form.getAll("languages"), amenities: form.getAll("amenities") });
  if (!parsed.success) return { fields: fieldErrors(parsed.error, t) };
  if (!(await getPropertySettings(session, parsed.data.id))) return { error: t("Unknown property.") };
  await updatePropertySettings(session, parsed.data);
  revalidatePath("/app", "layout");
  return { ok: t("Saved") };
}

export async function choosePlanAction(_prev: FormState, form: FormData): Promise<FormState> {
  const session = await requireManager();
  const t = translator(session.uiLang);
  const plan = z.enum(PLAN_CODES).safeParse(form.get("plan"));
  if (!plan.success) return { error: t("Choose a plan.") };
  const ok = await choosePlan(session, plan.data);
  revalidatePath("/app", "layout");
  return ok ? { ok: t("Plan updated") } : { error: t("The plan couldn't be changed.") };
}

export async function renameOrganizationAction(_prev: FormState, form: FormData): Promise<FormState> {
  const session = await requireManager();
  const t = translator(session.uiLang);
  const name = z.string().trim().min(2, "Enter your business name").max(120).safeParse(form.get("organizationName"));
  if (!name.success) return { fields: { organizationName: t(name.error.issues[0].message) } };
  await renameOrganization(session, name.data);
  revalidatePath("/app", "layout");
  return { ok: t("Saved") };
}

const memberSchema = z.object({
  name: z.string().trim().min(2, "Enter their name").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(200),
  role: z.enum(["receptionist", "manager"]),
  propertyIds: z.array(uuid),
});

export async function addMemberAction(_prev: SecretState, form: FormData): Promise<SecretState> {
  const session = await requireManager();
  const t = translator(session.uiLang);
  const parsed = memberSchema.safeParse({ ...Object.fromEntries(form), propertyIds: form.getAll("propertyIds") });
  if (!parsed.success) return { fields: fieldErrors(parsed.error, t) };
  const verdict = await checkEmail(parsed.data.email, { allowTypo: form.get("email_warned") === parsed.data.email });
  if (!verdict.ok) {
    const typo = verdict.reason === "typo";
    return { fields: { email: emailProblem(verdict, t) ?? "" }, suggestion: typo ? verdict.suggestion : undefined, warned: typo ? parsed.data.email : undefined };
  }
  const result = await addTeamMember(session, parsed.data);
  if (!result.ok) {
    return result.error === "email_taken"
      ? { fields: { email: t("This email already has a RiadPass account.") } }
      : { fields: { propertyIds: t("Choose at least one property for a receptionist.") } };
  }
  revalidatePath("/app/team");
  return { ok: t("Added"), password: result.password, email: parsed.data.email, name: parsed.data.name };
}

export async function setAccessAction(_prev: FormState, form: FormData): Promise<FormState> {
  const session = await requireManager();
  const t = translator(session.uiLang);
  const parsed = z
    .object({ id: uuid, role: z.enum(["receptionist", "manager"]), propertyIds: z.array(uuid) })
    .safeParse({ id: form.get("id"), role: form.get("role"), propertyIds: form.getAll("propertyIds") });
  if (!parsed.success) return { error: t("Check the role and properties.") };
  if (parsed.data.role === "receptionist" && parsed.data.propertyIds.length === 0) return { error: t("Choose at least one property for a receptionist.") };
  const ok = await setMemberAccess(session, parsed.data.id, parsed.data.role, parsed.data.propertyIds);
  revalidatePath("/app/team");
  return ok ? { ok: t("Access updated") } : { error: t("You can't change your own access.") };
}

export async function resetMemberPasswordAction(_prev: SecretState, form: FormData): Promise<SecretState> {
  const session = await requireManager();
  const t = translator(session.uiLang);
  const id = uuid.safeParse(form.get("id"));
  if (!id.success) return { error: t("Unknown person.") };
  const password = await resetMemberPassword(session, id.data);
  if (!password) return { error: t("You can't reset your own password here. Use Change password.") };
  revalidatePath("/app/team");
  return { ok: t("Reset"), password, email: String(form.get("email") ?? ""), name: String(form.get("name") ?? "") };
}

export async function removeMemberAction(_prev: FormState, form: FormData): Promise<FormState> {
  const session = await requireManager();
  const t = translator(session.uiLang);
  const id = uuid.safeParse(form.get("id"));
  if (!id.success) return { error: t("Unknown person.") };
  const ok = await removeMember(session, id.data);
  revalidatePath("/app/team");
  return ok ? { ok: t("Removed") } : { error: t("This person can't be removed.") };
}

export async function changePasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  const session = await requireStaff({ allowPasswordChange: true });
  const t = translator(session.uiLang);
  const current = String(form.get("current") ?? "");
  const next = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  const fields: Record<string, string> = {};
  if (session.hasPassword && !session.mustChangePassword && !(await checkPassword(session.userId, session.orgId, current))) {
    fields.current = t("That isn't your current password.");
  }
  if (next.length < MIN_PASSWORD_LENGTH) fields.password = t("Use at least {n} characters", { n: MIN_PASSWORD_LENGTH });
  else if (next.length > 200) fields.password = t("Too long");
  else if (isWeakPassword(next, [session.name, session.email])) fields.password = t("This password is too easy to guess. Use a longer mix of words, numbers or symbols.");
  else if (session.mustChangePassword && session.hasPassword && (await checkPassword(session.userId, session.orgId, next))) {
    fields.password = t("Choose a new password, not the temporary one.");
  }
  if (confirm !== next) fields.confirm = t("The two passwords are different");
  if (Object.keys(fields).length) return { fields };
  const persistent = await currentLoginIsPersistent();
  await changePassword(session, next);
  await startSession({ userId: session.userId, orgId: session.orgId, propertyId: session.propertyId, role: session.role, name: session.name }, { persistent });
  revalidatePath("/app", "layout");
  redirect(session.mustChangePassword ? "/app" : "/app/account?password=changed");
}

const photoSchema = z.object({ propertyId: uuid, photoId: uuid, op: z.enum(["cover", "left", "right", "delete"]) });

export async function photoAction(form: FormData) {
  const session = await requireManager();
  const parsed = photoSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return;
  const { propertyId, photoId, op } = parsed.data;
  if (op === "cover") await setCoverPhoto(session, propertyId, photoId);
  else if (op === "delete") await deletePhoto(session, propertyId, photoId);
  else await movePhoto(session, propertyId, photoId, op === "left" ? -1 : 1);
  revalidatePath("/app", "layout");
}
