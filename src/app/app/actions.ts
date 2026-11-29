"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { COUNTRY_CODES } from "@/lib/countries";
import { DOCUMENT_TYPES } from "@/lib/domain";
import {
  confirmGuest,
  createPersonalLink,
  propertyIsOpen,
  regeneratePublicQr,
  rejectGuest,
  reopenGuest,
  revokeLink,
  updateGuest,
} from "@/lib/staff";

export type ActionState = { error?: string; ok?: string };

const uuid = z.string().uuid();

export async function confirmAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const session = await requireStaff();
  const id = uuid.safeParse(form.get("id"));
  if (!id.success) return { error: "Unknown form." };
  const checks = ["present", "photo", "number"].every((k) => form.get(k) === "on");
  if (!checks) return { error: "Tick the three checks after comparing with the real document." };
  const room = String(form.get("room") ?? "").slice(0, 40);
  const ok = await confirmGuest(session, id.data, room);
  revalidatePath("/app", "layout");
  return ok ? { ok: "Confirmed" } : { error: "This form can no longer be confirmed." };
}

export async function rejectAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const session = await requireStaff();
  const id = uuid.safeParse(form.get("id"));
  if (!id.success) return { error: "Unknown form." };
  const reason = String(form.get("reason") ?? "").trim().slice(0, 200);
  if (!reason) return { error: "Choose or write a reason." };
  const ok = await rejectGuest(session, id.data, reason);
  revalidatePath("/app", "layout");
  return ok ? { ok: "Rejected" } : { error: "This form can no longer be rejected." };
}

export async function reopenAction(form: FormData) {
  const session = await requireStaff();
  const id = uuid.safeParse(form.get("id"));
  if (id.success) await reopenGuest(session, id.data);
  revalidatePath("/app", "layout");
}

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const editSchema = z
  .object({
    id: uuid,
    lastName: z.string().trim().min(1).max(80),
    firstNames: z.string().trim().min(1).max(120),
    sex: z.enum(["F", "M"]),
    dateOfBirth: date,
    placeOfBirth: z.string().trim().min(1).max(120),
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
  .refine((v) => v.departureDate >= v.arrivalDate, { path: ["departureDate"] });

export async function editAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const session = await requireStaff();
  const parsed = editSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((i) => String(i.path[0])))].join(", ");
    return { error: `Check these fields: ${fields}` };
  }
  const { id, ...edit } = parsed.data;
  const ok = await updateGuest(session, id, edit);
  if (!ok) return { error: "Declared forms can't be edited." };
  revalidatePath("/app", "layout");
  redirect(`/app/forms/${id}?saved=1`);
}

export async function createLinkAction(_prev: ActionState & { token?: string }, form: FormData): Promise<ActionState & { token?: string }> {
  const session = await requireStaff();
  const label = String(form.get("label") ?? "").trim().slice(0, 80);
  const days = Number(form.get("days") ?? 14);
  if (!label) return { error: "Add the guest or booking name so you can recognise the link later." };
  if (![1, 3, 7, 14, 30].includes(days)) return { error: "Choose how long the link stays open." };
  if (!(await propertyIsOpen(session.propertyId))) return { error: "Online check-in is paused for this property, so new links can't be created." };
  const { token } = await createPersonalLink(session, label, days);
  revalidatePath("/app/share");
  return { ok: "Link ready", token };
}

export async function revokeLinkAction(form: FormData) {
  const session = await requireStaff();
  const id = uuid.safeParse(form.get("id"));
  if (id.success) await revokeLink(session, id.data);
  revalidatePath("/app/share");
}

export async function regenerateQrAction() {
  const session = await requireStaff();
  if (!(await propertyIsOpen(session.propertyId))) return;
  await regeneratePublicQr(session);
  revalidatePath("/app/share");
}
