"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { CodeState } from "@/components/code-form";
import { createResetToken, findUserForReset, rateLimit, RESET_COOKIE, resetCookieOptions } from "@/lib/auth";
import { BAD_FORMAT, CODE_ERRORS, TOO_MANY } from "@/lib/code-messages";
import { checkCode, normalizeCode, sendCode } from "@/lib/email-codes";
import { mailReady } from "@/lib/mailer";
import { clientIp } from "@/lib/request";
import { CODE_COOKIE, codeCookieOptions, createCodePass, readCodePass } from "@/lib/reset-code";

export type ForgotState = { error?: string; email?: string };

async function deliver(email: string): Promise<"ok" | "limit" | "failed"> {
  const ip = await clientIp();
  const [ipOk, emailOk] = await Promise.all([rateLimit(`code:reset:ip:${ip}`, 15, 60 * 60), rateLimit(`code:reset:email:${email}`, 5, 60 * 60)]);
  if (!ipOk || !emailOk) return "limit";
  const userId = await findUserForReset(email);
  if (userId) {
    const result = await sendCode(userId, "reset");
    if (result.status === "failed") return "failed";
  }
  (await cookies()).set(CODE_COOKIE, await createCodePass(email, userId), codeCookieOptions());
  return "ok";
}

export async function requestResetCodeAction(_prev: ForgotState, form: FormData): Promise<ForgotState> {
  if (!mailReady()) return { error: "Email codes aren't available on this site yet." };
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter the email you use to log in.", email };
  const result = await deliver(email);
  if (result === "limit") return { error: "Too many codes asked for. Wait an hour and try again.", email };
  if (result === "failed") return { error: "We couldn't send the email just now. Try again in a minute.", email };
  redirect("/forgot/code");
}

export async function resendResetCodeAction() {
  const pass = await readCodePass((await cookies()).get(CODE_COOKIE)?.value);
  if (!pass) redirect("/forgot?code=expired");
  const result = await deliver(pass.email);
  redirect(result === "ok" ? "/forgot/code?sent=1" : `/forgot/code?sent=${result}`);
}

export async function checkResetCodeAction(_prev: CodeState, form: FormData): Promise<CodeState> {
  const store = await cookies();
  const pass = await readCodePass(store.get(CODE_COOKIE)?.value);
  if (!pass) redirect("/forgot?code=expired");
  const code = normalizeCode(form.get("code"));
  if (!code) return { error: BAD_FORMAT };
  const [ipOk, emailOk] = await Promise.all([rateLimit(`code:check:ip:${await clientIp()}`, 30, 60 * 60), rateLimit(`code:check:email:${pass.email}`, 12, 60 * 60)]);
  if (!ipOk || !emailOk) return { error: TOO_MANY };
  const result = pass.userId ? await checkCode(pass.userId, "reset", code) : "wrong";
  if (result !== "ok") return { error: CODE_ERRORS[result] };
  const token = await createResetToken(pass.email, "email");
  store.set(CODE_COOKIE, "", codeCookieOptions(0));
  if (!token) redirect("/forgot?code=expired");
  store.set(RESET_COOKIE, token, resetCookieOptions());
  redirect("/reset-password");
}
