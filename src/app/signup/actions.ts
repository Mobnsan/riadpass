"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { passwordSignupEnabled, rateLimit, signUpWithPassword, startSession } from "@/lib/auth";
import { isWeakPassword, MIN_PASSWORD_LENGTH } from "@/lib/auth-rules";
import { checkEmail, emailProblem } from "@/lib/email-check";
import { sendCode } from "@/lib/email-codes";
import { mailReady } from "@/lib/mailer";
import { clientIp } from "@/lib/request";

export type SignupState = { error?: string; fields?: Record<string, string>; values?: { name: string; email: string }; suggestion?: string; warned?: string };

const schema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(200),
  password: z.string().min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters`).max(200),
  confirm: z.string(),
  terms: z.literal("on", { message: "Accept the terms to continue" }),
});

export async function signupAction(_prev: SignupState, form: FormData): Promise<SignupState> {
  if (!passwordSignupEnabled()) return { error: "Sign up with Google or Facebook." };
  const raw = Object.fromEntries(form) as Record<string, string>;
  const values = { name: String(raw.name ?? ""), email: String(raw.email ?? "") };
  const parsed = schema.safeParse(raw);
  const fields: Record<string, string> = {};
  if (!parsed.success) for (const issue of parsed.error.issues) fields[String(issue.path[0])] ??= issue.message;
  if (raw.password && raw.confirm !== raw.password) fields.confirm = "The two passwords are different";
  if (parsed.success && isWeakPassword(parsed.data.password, [parsed.data.name, parsed.data.email])) fields.password = "This password is too easy to guess. Use a longer mix of words, numbers or symbols.";
  if (!parsed.success || Object.keys(fields).length) return { fields, values };

  const verdict = await checkEmail(parsed.data.email, { allowTypo: raw.email_warned === parsed.data.email });
  if (!verdict.ok) {
    return {
      fields: { email: emailProblem(verdict) ?? "" },
      values,
      suggestion: verdict.reason === "typo" ? verdict.suggestion : undefined,
      warned: verdict.reason === "typo" ? parsed.data.email : undefined,
    };
  }

  if (!(await rateLimit(`signup:ip:${await clientIp()}`, 10, 60 * 60))) {
    return { error: "Too many accounts created from this connection. Try again in an hour.", values };
  }
  const session = await signUpWithPassword(parsed.data.name, parsed.data.email, parsed.data.password);
  if (!session) return { fields: { email: "An account already uses this email. Log in instead." }, values };
  await startSession(session);
  if (mailReady()) {
    const sent = await sendCode(session.userId, "verify");
    redirect(sent.status === "sent" ? "/verify-email?sent=1" : "/verify-email?sent=failed");
  }
  redirect("/welcome");
}
