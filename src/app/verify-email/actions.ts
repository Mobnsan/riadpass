"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { CodeState } from "@/components/code-form";
import { rateLimit, requireUser, VERIFY_SKIP_COOKIE } from "@/lib/auth";
import { BAD_FORMAT, CODE_ERRORS, TOO_MANY } from "@/lib/code-messages";
import { checkCode, normalizeCode, sendCode } from "@/lib/email-codes";

export async function verifyCodeAction(_prev: CodeState, form: FormData): Promise<CodeState> {
  const user = await requireUser();
  if (user.emailVerified) redirect("/app");
  const code = normalizeCode(form.get("code"));
  if (!code) return { error: BAD_FORMAT };
  if (!(await rateLimit(`code:verify:${user.userId}`, 20, 60 * 60))) return { error: TOO_MANY };
  const result = await checkCode(user.userId, "verify", code);
  if (result !== "ok") return { error: CODE_ERRORS[result] };
  (await cookies()).set(VERIFY_SKIP_COOKIE, "", { path: "/", maxAge: 0 });
  redirect(user.orgId ? "/app?verified=1" : "/welcome?verified=1");
}

export async function resendVerifyAction() {
  const user = await requireUser();
  if (user.emailVerified) redirect("/app");
  if (!(await rateLimit(`code:send:${user.userId}`, 6, 60 * 60))) redirect("/verify-email?sent=limit");
  const result = await sendCode(user.userId, "verify");
  if (result.status === "wait") redirect(`/verify-email?wait=${result.seconds}`);
  redirect(result.status === "sent" ? "/verify-email?sent=1" : "/verify-email?sent=failed");
}

export async function verifyLaterAction() {
  const user = await requireUser();
  (await cookies()).set(VERIFY_SKIP_COOKIE, user.userId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 });
  redirect(user.orgId ? "/app" : "/welcome");
}
