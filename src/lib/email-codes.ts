import "server-only";
import { query } from "./db";
import { sendMail } from "./mailer";
import { codeEmail, type CodePurpose } from "./email-templates";

export type { CodePurpose };
export type SendCodeResult = { status: "sent"; email: string } | { status: "wait"; seconds: number } | { status: "failed" } | { status: "no_user" };
export type CheckCodeResult = "ok" | "wrong" | "expired" | "locked" | "missing";

export const CODE_TTL_SECONDS = 600;
export const CODE_COOLDOWN_SECONDS = 45;
export const CODE_MAX_ATTEMPTS = 5;

export function newCode(): string {
  const limit = Math.floor(0x100000000 / 1000000) * 1000000;
  for (;;) {
    const [n] = crypto.getRandomValues(new Uint32Array(1));
    if (n < limit) return String(n % 1000000).padStart(6, "0");
  }
}

export function normalizeCode(value: unknown): string | null {
  const digits = String(value ?? "").replace(/[\s-]/g, "").replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660));
  return /^\d{6}$/.test(digits) ? digits : null;
}

export async function hashCode(purpose: CodePurpose, userId: string, code: string): Promise<string> {
  const value = process.env.SESSION_SECRET;
  if (!value) throw new Error("SESSION_SECRET is not set");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(value), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`email-code:${purpose}:${userId}:${code}`));
  return Array.from(new Uint8Array(mac), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sendCode(userId: string, purpose: CodePurpose): Promise<SendCodeResult> {
  const code = newCode();
  const hash = await hashCode(purpose, userId, code);
  const [row] = await query(
    (sql) => sql<{ code_id: string | null; email: string; name: string; ui_language: string | null; wait_seconds: number }[]>`
      select * from create_email_code(${userId}, ${purpose}, ${hash}, ${CODE_TTL_SECONDS}, ${CODE_COOLDOWN_SECONDS})`,
  );
  if (!row) return { status: "no_user" };
  if (!row.code_id) return { status: "wait", seconds: Math.max(1, row.wait_seconds) };
  const mail = codeEmail({ purpose, code, name: row.name, lang: row.ui_language, minutes: CODE_TTL_SECONDS / 60 });
  const result = await sendMail({ to: row.email, ...mail }, { userId, purpose: `code_${purpose}` });
  return result.ok ? { status: "sent", email: row.email } : { status: "failed" };
}

export async function checkCode(userId: string, purpose: CodePurpose, code: string): Promise<CheckCodeResult> {
  const hash = await hashCode(purpose, userId, code);
  const [row] = await query((sql) => sql<{ result: CheckCodeResult }[]>`select check_email_code(${userId}, ${purpose}, ${hash}, ${CODE_MAX_ATTEMPTS}) as result`);
  return row?.result ?? "missing";
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return email;
  const shown = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${shown}${"•".repeat(Math.max(1, Math.min(6, local.length - shown.length)))}@${domain}`;
}
