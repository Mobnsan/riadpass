import "server-only";
import bcrypt from "bcryptjs";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { query, withOrg } from "./db";
import type { GoogleIdentity } from "./google";
import { DEFAULT_UI_LANG, isUiLang, type UiLang } from "./ui-lang";
export { MIN_PASSWORD_LENGTH } from "./auth-rules";

export type Role = "receptionist" | "manager";

export type TokenSession = { userId: string; orgId: string | null; propertyId: string | null; role: Role; name: string };

export type StaffSession = {
  userId: string;
  orgId: string;
  propertyId: string;
  role: Role;
  name: string;
  email: string;
  emailVerified: boolean;
  orgName: string;
  hasPassword: boolean;
  mustChangePassword: boolean;
  propertyCount: number;
  platformAdmin: boolean;
  uiLang: UiLang;
};

export type UserContext = {
  userId: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: Role;
  mustChangePassword: boolean;
  hasPassword: boolean;
  orgId: string | null;
  orgName: string | null;
  suspended: boolean;
  propertyId: string | null;
  propertyCount: number;
  platformAdmin: boolean;
  uiLang: UiLang;
};

export const SESSION_COOKIE = "rp_session";
const MAX_AGE_SECONDS = 60 * 60 * 12;
const DUMMY_HASH = "$2b$10$3wZNMiy9.79N8IQo6TxZl.ppo2odV7hqhoqqzfvEmeg4CG17c2CJ2";

bcrypt.setRandomFallback((length) => Array.from(crypto.getRandomValues(new Uint8Array(length))));

export function secret(): Uint8Array {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
  return new TextEncoder().encode(value);
}

export function platformAdminEmails(): string[] {
  return (process.env.PLATFORM_ADMIN_EMAILS ?? "")
    .split(/[,\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export async function createSessionToken(session: TokenSession): Promise<string> {
  return new SignJWT({ oid: session.orgId, pid: session.propertyId, role: session.role, name: session.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(session.userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(secret());
}

export async function readSessionToken(token: string | undefined): Promise<TokenSession | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (typeof payload.sub !== "string") return null;
    if (payload.role !== "receptionist" && payload.role !== "manager") return null;
    return {
      userId: payload.sub,
      orgId: typeof payload.oid === "string" ? payload.oid : null,
      propertyId: typeof payload.pid === "string" ? payload.pid : null,
      role: payload.role,
      name: String(payload.name ?? ""),
    };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<TokenSession | null> {
  const store = await cookies();
  return readSessionToken(store.get(SESSION_COOKIE)?.value);
}

type ContextRow = {
  user_id: string;
  name: string;
  email: string;
  email_verified: boolean;
  role: Role;
  must_change_password: boolean;
  has_password: boolean;
  organization_id: string | null;
  organization_name: string | null;
  suspended: boolean | null;
  property_id: string | null;
  property_count: number;
  ui_language: string;
};

export const loadUserContext = cache(async (userId: string, propertyId: string | null): Promise<UserContext | null> => {
  const [row] = await query((sql) => sql<ContextRow[]>`select * from staff_context(${userId}, ${propertyId})`);
  if (!row) return null;
  return {
    userId: row.user_id,
    name: row.name,
    email: row.email,
    emailVerified: row.email_verified,
    role: row.role,
    mustChangePassword: row.must_change_password,
    hasPassword: row.has_password,
    orgId: row.organization_id,
    orgName: row.organization_name,
    suspended: !!row.suspended,
    propertyId: row.property_id,
    propertyCount: row.property_count,
    platformAdmin: row.email_verified && platformAdminEmails().includes(row.email.toLowerCase()),
    uiLang: isUiLang(row.ui_language) ? row.ui_language : DEFAULT_UI_LANG,
  };
});

export const currentUser = cache(async (): Promise<UserContext | null> => {
  const token = await getSession();
  if (!token) return null;
  return loadUserContext(token.userId, token.propertyId);
});

export async function requireUser(): Promise<UserContext> {
  const user = await currentUser();
  if (!user) redirect("/auth/logout");
  return user;
}

export function staffFromUser(user: UserContext | null): StaffSession | null {
  if (!user?.orgId || !user.propertyId || user.suspended || user.mustChangePassword) return null;
  return {
    userId: user.userId,
    orgId: user.orgId,
    propertyId: user.propertyId,
    role: user.role,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    orgName: user.orgName ?? "",
    hasPassword: user.hasPassword,
    mustChangePassword: user.mustChangePassword,
    propertyCount: user.propertyCount,
    platformAdmin: user.platformAdmin,
    uiLang: user.uiLang,
  };
}

export async function requireStaff(options: { allowPasswordChange?: boolean } = {}): Promise<StaffSession> {
  const user = await requireUser();
  if (!user.orgId) redirect(user.platformAdmin ? "/admin" : "/welcome");
  if (user.suspended) redirect("/suspended");
  if (user.mustChangePassword && !options.allowPasswordChange) redirect("/app/password");
  if (!user.propertyId) redirect("/no-access");
  return {
    userId: user.userId,
    orgId: user.orgId,
    propertyId: user.propertyId,
    role: user.role,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    orgName: user.orgName ?? "",
    hasPassword: user.hasPassword,
    mustChangePassword: user.mustChangePassword,
    propertyCount: user.propertyCount,
    platformAdmin: user.platformAdmin,
    uiLang: user.uiLang,
  };
}

export async function requireManager(): Promise<StaffSession> {
  const session = await requireStaff();
  if (session.role !== "manager") redirect("/app");
  return session;
}

export async function requireAdmin(): Promise<UserContext> {
  const user = await requireUser();
  if (!user.platformAdmin) redirect("/app");
  return user;
}

export async function verifyCredentials(email: string, password: string): Promise<TokenSession | null> {
  const rows = await query(
    (sql) => sql<{ user_id: string; organization_id: string | null; password_hash: string | null; role: Role; name: string }[]>`
      select * from find_user_for_login(${email.trim()})
    `,
  );
  const user = rows[0];
  const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
  if (!user?.password_hash || !ok) return null;
  return { userId: user.user_id, orgId: user.organization_id, propertyId: null, role: user.role, name: user.name };
}

export async function checkPassword(userId: string, orgId: string, password: string): Promise<boolean> {
  const [row] = await withOrg(orgId, (tx) => tx<{ password_hash: string | null }[]>`select password_hash from users where id = ${userId}`);
  const ok = await bcrypt.compare(password, row?.password_hash ?? DUMMY_HASH);
  return !!row?.password_hash && ok;
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export function temporaryPassword(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

export async function rateLimit(key: string, max: number, windowSeconds: number): Promise<boolean> {
  const [row] = await query((sql) => sql<{ ok: boolean }[]>`select hit_rate_limit(${key}, ${max}, ${windowSeconds}) as ok`);
  return row.ok;
}

export async function clearRateLimit(key: string): Promise<void> {
  await query((sql) => sql`select clear_rate_limit(${key})`);
}

export async function setUiLanguage(userId: string, lang: UiLang): Promise<void> {
  await query((sql) => sql`select set_ui_language(${userId}, ${lang})`);
}

export function sessionCookieOptions() {
  return { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: MAX_AGE_SECONDS };
}

export async function startSession(session: TokenSession): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, await createSessionToken(session), sessionCookieOptions());
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function signInWithGoogle(identity: GoogleIdentity): Promise<TokenSession | null> {
  const rows = await query(
    (sql) => sql<{ user_id: string; organization_id: string | null; role: Role; name: string }[]>`
      select * from find_user_for_google(${identity.sub}, ${identity.email})
    `,
  );
  const user = rows[0];
  if (!user || user.role !== "manager") return null;
  return { userId: user.user_id, orgId: user.organization_id, propertyId: null, role: user.role, name: user.name };
}

export type GoogleSignup = { kind: "created"; session: TokenSession } | { kind: "email_taken" };

export async function signUpWithGoogle(identity: GoogleIdentity): Promise<GoogleSignup> {
  const [row] = await query(
    (sql) => sql<{ id: string | null }[]>`
      select register_user(${identity.name || identity.email.split("@")[0]}, ${identity.email}, ${null}, ${identity.sub}, ${true}) as id
    `,
  );
  if (!row.id) return { kind: "email_taken" };
  return { kind: "created", session: { userId: row.id, orgId: null, propertyId: null, role: "manager", name: identity.name } };
}

export async function signUpWithPassword(name: string, email: string, password: string): Promise<TokenSession | null> {
  const hash = await hashPassword(password);
  const [row] = await query(
    (sql) => sql<{ id: string | null }[]>`select register_user(${name}, ${email}, ${hash}, ${null}, ${false}) as id`,
  );
  if (!row.id) return null;
  return { userId: row.id, orgId: null, propertyId: null, role: "manager", name };
}

export const RESET_COOKIE = "rp_reset";
const RESET_SECONDS = 600;

export function resetCookieOptions(maxAge = RESET_SECONDS) {
  return { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge };
}

export async function createResetToken(email: string): Promise<string | null> {
  const [row] = await query((sql) => sql<{ user_id: string }[]>`select * from find_user_for_reset(${email})`);
  if (!row) return null;
  return new SignJWT({ purpose: "reset", email: email.toLowerCase() })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(row.user_id)
    .setIssuedAt()
    .setExpirationTime(`${RESET_SECONDS}s`)
    .sign(secret());
}

export async function readResetToken(token: string | undefined): Promise<{ userId: string; email: string } | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (payload.purpose !== "reset" || typeof payload.sub !== "string" || typeof payload.email !== "string") return null;
    return { userId: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}

export async function completePasswordReset(reset: { userId: string; email: string }, password: string): Promise<TokenSession | null> {
  const hash = await hashPassword(password);
  const [row] = await query(
    (sql) => sql<{ user_id: string; organization_id: string | null; role: Role; name: string }[]>`
      select * from reset_password(${reset.userId}, ${reset.email}, ${hash})`,
  );
  if (!row) return null;
  return { userId: row.user_id, orgId: row.organization_id, propertyId: null, role: row.role, name: row.name };
}

export type LinkResult = "linked" | "taken";

export async function linkGoogle(session: { userId: string; orgId: string }, identity: GoogleIdentity): Promise<LinkResult> {
  try {
    await withOrg(session.orgId, async (tx) => {
      await tx`update users set google_sub = ${identity.sub} where id = ${session.userId} and role = 'manager'`;
      await tx`
        insert into audit_log (organization_id, user_id, action, target_type, target_id, detail)
        values (${session.orgId}, ${session.userId}, 'google_linked', 'user', ${session.userId}, ${tx.json({ email: identity.email, how: "account page" })})`;
    });
    return "linked";
  } catch (error) {
    if ((error as { code?: string }).code === "23505") return "taken";
    throw error;
  }
}

export async function unlinkGoogle(session: StaffSession): Promise<boolean> {
  return withOrg(session.orgId, async (tx) => {
    const rows = await tx`
      update users set google_sub = null
      where id = ${session.userId} and google_sub is not null and password_hash is not null
      returning id`;
    if (rows.length === 0) return false;
    await tx`
      insert into audit_log (organization_id, user_id, action, target_type, target_id)
      values (${session.orgId}, ${session.userId}, 'google_unlinked', 'user', ${session.userId})`;
    return true;
  });
}

export async function changePassword(session: StaffSession, newPassword: string): Promise<void> {
  const hash = await hashPassword(newPassword);
  await withOrg(session.orgId, async (tx) => {
    await tx`update users set password_hash = ${hash}, must_change_password = false where id = ${session.userId}`;
    await tx`
      insert into audit_log (organization_id, user_id, action, target_type, target_id)
      values (${session.orgId}, ${session.userId}, 'password_changed', 'user', ${session.userId})`;
  });
}

export type Account = { name: string; email: string; role: Role; hasPassword: boolean; googleLinked: boolean };

export async function getAccount(session: StaffSession): Promise<Account> {
  const [row] = await withOrg(session.orgId, (tx) =>
    tx<{ name: string; email: string; role: Role; has_password: boolean; google_linked: boolean }[]>`
      select name, email, role, password_hash is not null as has_password, google_sub is not null as google_linked
      from users where id = ${session.userId}`,
  );
  return { name: row.name, email: row.email, role: row.role, hasPassword: row.has_password, googleLinked: row.google_linked };
}
