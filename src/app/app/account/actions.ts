"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { endSession, requireStaff, requireUser, setUiLanguage, signOutOtherDevices, unlinkFacebook, unlinkGoogle } from "@/lib/auth";
import { deleteOwnAccount } from "@/lib/privacy";
import { isUiLang } from "@/lib/ui-lang";

export async function unlinkGoogleAction() {
  const session = await requireStaff();
  const done = await unlinkGoogle(session);
  redirect(`/app/account?google=${done ? "unlinked" : "unlink_blocked"}`);
}

export async function setLanguageAction(form: FormData) {
  const user = await requireUser();
  const lang = form.get("lang");
  if (isUiLang(lang)) await setUiLanguage(user.userId, lang);
  revalidatePath("/", "layout");
  redirect(String(form.get("back") ?? "") === "welcome" ? "/welcome" : "/app/account?language=saved");
}

export async function signOutOthersAction() {
  const user = await requireUser();
  const count = await signOutOtherDevices(user);
  redirect(`/app/account?devices=${count}`);
}

export async function deleteAccountAction(form: FormData) {
  const session = await requireStaff();
  if (session.role !== "manager") redirect("/app/account?delete=not_manager");
  const result = await deleteOwnAccount(session.userId, String(form.get("confirm") ?? "").slice(0, 200));
  if (result !== "deleted") redirect(`/app/account?delete=${result}#delete-account`);
  await endSession();
  redirect("/login?deleted=1");
}

export async function unlinkFacebookAction() {
  const session = await requireStaff();
  const done = await unlinkFacebook(session);
  redirect(`/app/account?facebook=${done ? "unlinked" : "unlink_blocked"}`);
}
