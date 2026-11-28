"use server";

import { redirect } from "next/navigation";
import { endSession, startSession, verifyCredentials } from "@/lib/auth";

type State = { error: string; email?: string };

const attempts = new Map<string, { count: number; until: number }>();

export async function loginAction(_prev: State, form: FormData): Promise<State> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password.", email };

  const now = Date.now();
  const record = attempts.get(email);
  if (record && record.count >= 5 && record.until > now) {
    return { error: "Too many attempts. Wait 10 minutes and try again.", email };
  }

  const session = await verifyCredentials(email, password);
  if (!session) {
    const count = record && record.until > now ? record.count + 1 : 1;
    attempts.set(email, { count, until: now + 10 * 60_000 });
    return { error: "Wrong email or password.", email };
  }

  attempts.delete(email);
  await startSession(session);
  redirect("/app");
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}
