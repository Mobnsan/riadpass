"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStaff, requireUser, setUiLanguage, signOutOtherDevices, unlinkGoogle } from "@/lib/auth";
import { flattenGuestDict } from "@/lib/machine-dict";
import { machineTranslation } from "@/lib/translate";
import { isBuiltinUiLang, isUiLang, staffSourceStrings } from "@/lib/ui-lang";

export async function unlinkGoogleAction() {
  const session = await requireStaff();
  const done = await unlinkGoogle(session);
  redirect(`/app/account?google=${done ? "unlinked" : "unlink_blocked"}`);
}

export async function setLanguageAction(form: FormData) {
  const user = await requireUser();
  const lang = form.get("lang");
  const welcome = String(form.get("back") ?? "") === "welcome";
  if (!isUiLang(lang)) redirect(welcome ? "/welcome" : "/app/account");
  if (!isBuiltinUiLang(lang) && !(await Promise.all([machineTranslation("staff", lang, staffSourceStrings()), machineTranslation("guest", lang, flattenGuestDict())]))[0]) {
    redirect(welcome ? "/welcome?language=unavailable" : "/app/account?language=unavailable");
  }
  await setUiLanguage(user.userId, lang);
  revalidatePath("/", "layout");
  redirect(welcome ? "/welcome" : "/app/account?language=saved");
}

export async function signOutOthersAction() {
  const user = await requireUser();
  const count = await signOutOtherDevices(user);
  redirect(`/app/account?devices=${count}`);
}
