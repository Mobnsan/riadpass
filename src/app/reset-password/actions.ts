"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { completePasswordReset, RESET_COOKIE, readResetToken, startSession } from "@/lib/auth";
import { isWeakPassword, MIN_PASSWORD_LENGTH } from "@/lib/auth-rules";

export type ResetState = { fields?: Record<string, string> };

export async function resetPasswordAction(_prev: ResetState, form: FormData): Promise<ResetState> {
  const store = await cookies();
  const reset = await readResetToken(store.get(RESET_COOKIE)?.value);
  if (!reset) redirect("/forgot?google=reset_expired");
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  const fields: Record<string, string> = {};
  if (password.length < MIN_PASSWORD_LENGTH) fields.password = `Use at least ${MIN_PASSWORD_LENGTH} characters`;
  else if (password.length > 200) fields.password = "Too long";
  else if (isWeakPassword(password, [reset.email])) fields.password = "This password is too easy to guess. Use a longer mix of words, numbers or symbols.";
  if (confirm !== password) fields.confirm = "The two passwords are different";
  if (Object.keys(fields).length) return { fields };
  const session = await completePasswordReset(reset, password);
  store.set(RESET_COOKIE, "", { path: "/", maxAge: 0 });
  if (!session) redirect("/forgot?google=no_account");
  await startSession(session);
  redirect("/app?password=reset");
}
