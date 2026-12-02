"use server";

import { redirect } from "next/navigation";
import { clearRateLimit, endSession, rateLimit, startSession, verifyCredentials } from "@/lib/auth";
import { clientIp } from "@/lib/request";

type State = { error: string; email?: string; remember?: boolean };

export async function loginAction(_prev: State, form: FormData): Promise<State> {
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(form.get("password") ?? "").slice(0, 200);
  const remember = form.get("remember") === "on";
  if (!email || !password) return { error: "Enter your email and password.", email, remember };

  const emailKey = `login:email:${email}`;
  const [emailOk, ipOk] = await Promise.all([rateLimit(emailKey, 8, 15 * 60), rateLimit(`login:ip:${await clientIp()}`, 40, 15 * 60)]);
  if (!emailOk || !ipOk) return { error: "Too many attempts. Wait 15 minutes and try again.", email, remember };

  const session = await verifyCredentials(email, password);
  if (!session) return { error: "Wrong email or password.", email, remember };

  await clearRateLimit(emailKey);
  await startSession(session, { persistent: remember });
  redirect("/app");
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}
