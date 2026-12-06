"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireManager, requireStaff } from "@/lib/auth";
import { translator } from "@/lib/ui-lang";
import { COUNTRY_CODES } from "@/lib/countries";
import { DOCUMENT_TYPES, isAdultOn, isRealDate, MAX_STAY_NIGHTS, nightsBetweenIso } from "@/lib/domain";
import {
  confirmGuest,
  createPersonalLink,
  propertyIsOpen,
  regeneratePublicQr,
  rejectGuest,
  reopenGuest,
  revokeLink,
  updateGuest,
  markDeclared,
  parseGuestIds,
  undeclare,
} from "@/lib/staff";

export type ActionState = { error?: string; ok?: string };

const uuid = z.string().uuid();

export async function confirmAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const session = await requireStaff();
  const t = translator(session.uiLang);
  const id = uuid.safeParse(form.get("id"));
  if (!id.success) return { error: t("Unknown form.") };
  const checks = ["present", "photo", "number"].every((k) => form.get(k) === "on");
  if (!checks) return { error: t("Tick the three checks after comparing with the real document.") };
  const room = String(form.get("room") ?? "").slice(0, 40);
  const ok = await confirmGuest(session, id.data, room);
  revalidatePath("/app", "layout");
  return ok ? { ok: t("Confirmed") } : { error: t("This form can no longer be confirmed.") };
}

export async function rejectAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const session = await requireStaff();
  const t = translator(session.uiLang);
  const id = uuid.safeParse(form.get("id"));
  if (!id.success) return { error: t("Unknown form.") };
  const reason = String(form.get("reason") ?? "").trim().slice(0, 200);
  if (!reason) return { error: t("Choose or write a reason.") };
  const ok = await rejectGuest(session, id.data, reason);
  revalidatePath("/app", "layout");
  return ok ? { ok: t("Rejected") } : { error: t("This form can no longer be rejected.") };
}

export async function reopenAction(form: FormData) {
  const session = await requireStaff();
  const id = uuid.safeParse(form.get("id"));
  if (id.success) await reopenGuest(session, id.data);
  revalidatePath("/app", "layout");
}

const FIELD_LABELS: Record<string, string> = {
  lastName: "Last name",
  firstNames: "First names",
  sex: "Sex",
  dateOfBirth: "Date of birth",
  placeOfBirth: "Place of birth",
  nationality: "Nationality",
  countryOfResidence: "Country of residence",
  address: "Address",
  city: "City",
  documentType: "Document",
  documentNumber: "Document number",
  arrivalDate: "Arrival",
  departureDate: "Departure",
  room: "Room",
};

const date = z.string().refine(isRealDate);
const name = (max: number) => z.string().trim().min(1).max(max).refine((v) => /\p{L}/u.test(v));
const editSchema = z
  .object({
    id: uuid,
    lastName: name(80),
    firstNames: name(120),
    sex: z.enum(["F", "M"]),
    dateOfBirth: date.refine((v) => v >= "1900-01-01"),
    placeOfBirth: name(120),
    nationality: z.string().refine((v) => COUNTRY_CODES.includes(v)),
    countryOfResidence: z.string().refine((v) => COUNTRY_CODES.includes(v)),
    address: z.string().trim().min(1).max(200),
    city: z.string().trim().min(1).max(100),
    documentType: z.enum(DOCUMENT_TYPES),
    documentNumber: z.string().trim().regex(/^[A-Za-z0-9-]{4,20}$/),
    arrivalDate: date,
    departureDate: date,
    room: z.string().trim().max(40),
  })
  .refine((v) => v.departureDate >= v.arrivalDate && nightsBetweenIso(v.arrivalDate, v.departureDate) <= MAX_STAY_NIGHTS, { path: ["departureDate"] })
  .refine((v) => isAdultOn(v.dateOfBirth, v.arrivalDate), { path: ["dateOfBirth"] });

export async function editAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const session = await requireStaff();
  const t = translator(session.uiLang);
  const parsed = editSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((i) => t(FIELD_LABELS[String(i.path[0])] ?? String(i.path[0]))))].join(", ");
    return { error: t("Check these fields: {fields}", { fields }) };
  }
  const { id, ...edit } = parsed.data;
  const ok = await updateGuest(session, id, edit);
  if (!ok) return { error: t("Declared forms can't be edited.") };
  revalidatePath("/app", "layout");
  redirect(`/app/forms/${id}?saved=1`);
}

export async function createLinkAction(_prev: ActionState & { token?: string }, form: FormData): Promise<ActionState & { token?: string }> {
  const session = await requireStaff();
  const t = translator(session.uiLang);
  const label = String(form.get("label") ?? "").trim().slice(0, 80);
  const days = Number(form.get("days") ?? 14);
  if (!label) return { error: t("Add the guest or booking name so you can recognise the link later.") };
  if (![1, 3, 7, 14, 30].includes(days)) return { error: t("Choose how long the link stays open.") };
  if (!(await propertyIsOpen(session.propertyId))) return { error: t("Online check-in is paused for this property, so new links can't be created.") };
  const { token } = await createPersonalLink(session, label, days);
  revalidatePath("/app/share");
  return { ok: t("Link ready"), token };
}

export async function revokeLinkAction(form: FormData) {
  const session = await requireStaff();
  const id = uuid.safeParse(form.get("id"));
  if (id.success) await revokeLink(session, id.data);
  revalidatePath("/app/share");
}

export async function regenerateQrAction() {
  const session = await requireManager();
  if (!(await propertyIsOpen(session.propertyId))) return;
  await regeneratePublicQr(session);
  revalidatePath("/app/share");
}

export async function declareAction(form: FormData) {
  const session = await requireStaff();
  const ids = parseGuestIds(String(form.get("ids") ?? ""));
  const count = await markDeclared(session, ids);
  revalidatePath("/app", "layout");
  redirect(`/app/stdn?declared=${count}`);
}

export async function undeclareAction(form: FormData) {
  const session = await requireStaff();
  const id = uuid.safeParse(form.get("id"));
  if (session.role !== "manager" || !id.success) redirect("/app/stdn?tab=declared");
  await undeclare(session, id.data);
  revalidatePath("/app", "layout");
  redirect("/app/stdn?tab=declared&undone=1");
}
