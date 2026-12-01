"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStaff, requireUser, setUiLanguage, signOutOtherDevices, unlinkGoogle } from "@/lib/auth";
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
  const count = await signOutOtherDevices(user.userId);
  redirect(`/app/account?devices=${count}`);
}
