import "server-only";
import bcrypt from "bcryptjs";
import { jwtVerify, SignJWT } from "jose";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { query, withOrg } from "./db";
import { mailReady } from "./mailer";
import type { FacebookIdentity } from "./facebook";
import type { GoogleIdentity } from "./google";
import { DEFAULT_UI_LANG, isUiLang, type UiLang } from "./ui-lang";
export { MIN_PASSWORD_LENGTH } from "./auth-rules";

export type Role = "receptionist" | "manager";

export type TokenSession = { userId: string; orgId: string | null; propertyId: string | null; role: Role; name: string; version?: number };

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
  sessionVersion: number;
};

export const SESSION_COOKIE = "rp_session";
export const REFRESH_COOKIE = "rp_refresh";
const ACCESS_SECONDS = 60 * 15;
const PERSISTENT_SECONDS = 60 * 60 * 24 * 30;
const BROWSER_SESSION_SECONDS = 60 * 60 * 12;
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
  const [row] = await query((sql) => sql<{ v: number | null }[]>`select user_session_version(${session.userId}) as v`);
  return new SignJWT({ oid: session.orgId, pid: session.propertyId, role: session.role, name: session.name, sv: row?.v ?? 0 })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(session.userId)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_SECONDS}s`)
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
      version: typeof payload.sv === "number" ? payload.sv : 0,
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
  session_version: number;
};

export const loadUserContext = cache(async (userId: string, propertyId: string | null): Promise<UserContext | null> => {
  const [row] = await query((sql) => sql<ContextRow[]>`select * from staff_context(${userId}, ${propertyId})`);
  if (!row) return null;
  const email = row.email.toLowerCase();
  const platformAdmin =
    row.email_verified &&
    (platformAdminEmails().includes(email) ||
      (await query((sql) => sql<{ ok: boolean }[]>`select is_platform_admin(${email}) as ok`))[0]?.ok === true);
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
    platformAdmin,
    uiLang: isUiLang(row.ui_language) ? row.ui_language : DEFAULT_UI_LANG,
    sessionVersion: row.session_version ?? 0,
  };
});

export const currentUser = cache(async (): Promise<UserContext | null> => {
  const token = await getSession();
  if (!token) return null;
  const user = await loadUserContext(token.userId, token.propertyId);
  if (!user || (token.version ?? 0) !== user.sessionVersion) return null;
  return user;
});

export async function requireUser(): Promise<UserContext> {
  const user = await currentUser();
  if (user) return user;
  redirect((await getSession()) ? "/auth/logout" : "/login");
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

export const VERIFY_SKIP_COOKIE = "rp_verify_later";

export async function needsEmailVerification(user: UserContext): Promise<boolean> {
  if (user.emailVerified || user.role !== "manager" || !user.hasPassword || !mailReady()) return false;
  return (await cookies()).get(VERIFY_SKIP_COOKIE)?.value !== user.userId;
}

export async function requireStaff(options: { allowPasswordChange?: boolean } = {}): Promise<StaffSession> {
  const user = await requireUser();
  if (await needsEmailVerification(user)) redirect("/verify-email");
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

export function preferredUiLang(acceptLanguage: string | null | undefined): UiLang {
  for (const part of (acceptLanguage ?? "").split(",")) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if (isUiLang(code)) return code;
  }
  return DEFAULT_UI_LANG;
}

async function applyBrowserLanguage(userId: string): Promise<void> {
  const lang = preferredUiLang((await headers()).get("accept-language"));
  if (lang !== DEFAULT_UI_LANG) await setUiLanguage(userId, lang);
}

export async function setUiLanguage(userId: string, lang: UiLang): Promise<void> {
  await query((sql) => sql`select set_ui_language(${userId}, ${lang})`);
}

function secureCookie() {
  return { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };
}

export function sessionCookieOptions() {
  return { ...secureCookie(), maxAge: ACCESS_SECONDS };
}

export function refreshCookieOptions(persistent: boolean) {
  return persistent ? { ...secureCookie(), maxAge: PERSISTENT_SECONDS } : secureCookie();
}

function newRefreshToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export type SessionCookie = { name: string; value: string; options: ReturnType<typeof secureCookie> & { maxAge?: number } };

export async function issueSessionCookies(session: TokenSession, options: { persistent: boolean; replacing?: string }): Promise<SessionCookie[]> {
  if (options.replacing) await revokeRefreshToken(options.replacing);
  const refresh = newRefreshToken();
  const lifetime = options.persistent ? PERSISTENT_SECONDS : BROWSER_SESSION_SECONDS;
  const hash = await hashToken(refresh);
  await query((sql) => sql`select issue_refresh_token(${session.userId}, ${hash}, ${session.propertyId}, ${options.persistent}, ${lifetime})`);
  return [
    { name: SESSION_COOKIE, value: await createSessionToken(session), options: sessionCookieOptions() },
    { name: REFRESH_COOKIE, value: refresh, options: refreshCookieOptions(options.persistent) },
  ];
}

export async function startSession(session: TokenSession, options: { persistent?: boolean } = {}): Promise<void> {
  const store = await cookies();
  const cookiesToSet = await issueSessionCookies(session, { persistent: options.persistent ?? true, replacing: store.get(REFRESH_COOKIE)?.value });
  for (const c of cookiesToSet) store.set(c.name, c.value, c.options);
}

export async function updateSession(session: TokenSession): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, await createSessionToken(session), sessionCookieOptions());
  const refresh = store.get(REFRESH_COOKIE)?.value;
  if (!refresh) return;
  const hash = await hashToken(refresh);
  await query((sql) => sql`select set_refresh_property(${hash}, ${session.propertyId})`);
}

export type RefreshedSession = { session: TokenSession; access: string; refresh: string | null; persistent: boolean };

export async function refreshSession(refreshToken: string): Promise<RefreshedSession | null> {
  const next = newRefreshToken();
  const [row] = await query(
    async (sql) =>
      sql<{ user_id: string; organization_id: string | null; role: Role; name: string; property_id: string | null; persistent: boolean; rotated: boolean }[]>`
        select * from rotate_refresh_token(${await hashToken(refreshToken)}, ${await hashToken(next)})`,
  );
  if (!row) return null;
  const session: TokenSession = { userId: row.user_id, orgId: row.organization_id, propertyId: row.property_id, role: row.role, name: row.name };
  return { session, access: await createSessionToken(session), refresh: row.rotated ? next : null, persistent: row.persistent };
}

export async function revokeRefreshToken(refreshToken: string): Promise<void> {
  await query(async (sql) => sql`select revoke_refresh_family(${await hashToken(refreshToken)})`);
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const refresh = store.get(REFRESH_COOKIE)?.value;
  if (refresh) await revokeRefreshToken(refresh);
  store.delete(SESSION_COOKIE);
  store.delete(REFRESH_COOKIE);
}

export async function signOutOtherDevices(user: UserContext): Promise<number> {
  const store = await cookies();
  const hash = await hashToken(store.get(REFRESH_COOKIE)?.value ?? "");
  const [row] = await query((sql) => sql<{ n: number }[]>`select revoke_user_refresh_tokens(${user.userId}, ${hash}) as n`);
  store.set(SESSION_COOKIE, await createSessionToken({ userId: user.userId, orgId: user.orgId, propertyId: user.propertyId, role: user.role, name: user.name }), sessionCookieOptions());
  return row.n;
}

export async function otherSignedInDevices(userId: string): Promise<number> {
  const store = await cookies();
  const hash = await hashToken(store.get(REFRESH_COOKIE)?.value ?? "");
  const [row] = await query((sql) => sql<{ n: number }[]>`select user_signed_in_devices(${userId}, ${hash}) as n`);
  return row.n;
}

export async function currentLoginIsPersistent(): Promise<boolean> {
  const store = await cookies();
  const refresh = store.get(REFRESH_COOKIE)?.value;
  if (!refresh) return true;
  const hash = await hashToken(refresh);
  const [row] = await query((sql) => sql<{ p: boolean | null }[]>`select refresh_family_persistent(${hash}) as p`);
  return row.p ?? true;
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

export async function socialConflictKind(email: string): Promise<"staff_account" | "unverified" | "email_taken"> {
  const [row] = await query((sql) => sql<{ kind: string | null }[]>`select social_conflict_kind(${email}) as kind`);
  return row?.kind === "staff_account" || row?.kind === "unverified" ? row.kind : "email_taken";
}

export type GoogleSignup = { kind: "created"; session: TokenSession } | { kind: "email_taken" };

export async function signUpWithGoogle(identity: GoogleIdentity): Promise<GoogleSignup> {
  const [row] = await query(
    (sql) => sql<{ id: string | null }[]>`
      select register_user(${identity.name || identity.email.split("@")[0]}, ${identity.email}, ${null}, ${identity.sub}, ${true}) as id
    `,
  );
  if (!row.id) return { kind: "email_taken" };
  await applyBrowserLanguage(row.id);
  return { kind: "created", session: { userId: row.id, orgId: null, propertyId: null, role: "manager", name: identity.name } };
}

export async function signInWithFacebook(identity: FacebookIdentity): Promise<TokenSession | null> {
  const [user] = await query(
    (sql) => sql<{ user_id: string; organization_id: string | null; role: Role; name: string }[]>`select * from find_user_for_facebook(${identity.id})`,
  );
  if (!user) return null;
  return { userId: user.user_id, orgId: user.organization_id, propertyId: null, role: user.role, name: user.name };
}

export type FacebookSignup = { kind: "created"; session: TokenSession } | { kind: "email_taken" } | { kind: "no_email" };

export async function signUpWithFacebook(identity: FacebookIdentity): Promise<FacebookSignup> {
  if (!identity.email) return { kind: "no_email" };
  const name = identity.name || identity.email.split("@")[0];
  const [row] = await query((sql) => sql<{ id: string | null }[]>`select register_facebook_user(${name}, ${identity.email}, ${identity.id}) as id`);
  if (!row.id) return { kind: "email_taken" };
  await applyBrowserLanguage(row.id);
  return { kind: "created", session: { userId: row.id, orgId: null, propertyId: null, role: "manager", name } };
}

export async function linkFacebook(session: { userId: string; orgId: string }, identity: FacebookIdentity): Promise<LinkResult> {
  try {
    await withOrg(session.orgId, async (tx) => {
      await tx`update users set facebook_id = ${identity.id} where id = ${session.userId} and role = 'manager'`;
      await tx`
        insert into audit_log (organization_id, user_id, action, target_type, target_id, detail)
        values (${session.orgId}, ${session.userId}, 'facebook_linked', 'user', ${session.userId}, ${tx.json({ how: "account page" })})`;
    });
    return "linked";
  } catch (error) {
    if ((error as { code?: string }).code === "23505") return "taken";
    throw error;
  }
}

export async function unlinkFacebook(session: StaffSession): Promise<boolean> {
  return withOrg(session.orgId, async (tx) => {
    const rows = await tx`
      update users set facebook_id = null
      where id = ${session.userId} and facebook_id is not null and (password_hash is not null or google_sub is not null)
      returning id`;
    if (rows.length === 0) return false;
    await tx`
      insert into audit_log (organization_id, user_id, action, target_type, target_id)
      values (${session.orgId}, ${session.userId}, 'facebook_unlinked', 'user', ${session.userId})`;
    return true;
  });
}

export function passwordSignupEnabled(): boolean {
  return process.env.PASSWORD_SIGNUP === "1";
}

export async function signUpWithPassword(name: string, email: string, password: string): Promise<TokenSession | null> {
  const hash = await hashPassword(password);
  const [row] = await query(
    (sql) => sql<{ id: string | null }[]>`select register_user(${name}, ${email}, ${hash}, ${null}, ${false}) as id`,
  );
  if (!row.id) return null;
  await applyBrowserLanguage(row.id);
  return { userId: row.id, orgId: null, propertyId: null, role: "manager", name };
}

export const RESET_COOKIE = "rp_reset";
const RESET_SECONDS = 600;

export function resetCookieOptions(maxAge = RESET_SECONDS) {
  return { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge };
}

export async function findUserForReset(email: string): Promise<string | null> {
  const [row] = await query((sql) => sql<{ user_id: string }[]>`select * from find_user_for_reset(${email.trim().toLowerCase()})`);
  return row?.user_id ?? null;
}

export type ResetPass = { userId: string; email: string; how: "google" | "email" };

export async function createResetToken(email: string, how: ResetPass["how"] = "google"): Promise<string | null> {
  const [row] = await query((sql) => sql<{ user_id: string }[]>`select * from find_user_for_reset(${email})`);
  if (!row) return null;
  return new SignJWT({ purpose: "reset", email: email.toLowerCase(), how })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(row.user_id)
    .setIssuedAt()
    .setExpirationTime(`${RESET_SECONDS}s`)
    .sign(secret());
}

export async function readResetToken(token: string | undefined): Promise<ResetPass | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (payload.purpose !== "reset" || typeof payload.sub !== "string" || typeof payload.email !== "string") return null;
    return { userId: payload.sub, email: payload.email, how: payload.how === "email" ? "email" : "google" };
  } catch {
    return null;
  }
}

export async function completePasswordReset(reset: ResetPass, password: string): Promise<TokenSession | null> {
  const hash = await hashPassword(password);
  const [row] = await query(
    (sql) => sql<{ user_id: string; organization_id: string | null; role: Role; name: string }[]>`
      select * from reset_password(${reset.userId}, ${reset.email}, ${hash}, ${reset.how})`,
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
      where id = ${session.userId} and google_sub is not null and (password_hash is not null or facebook_id is not null)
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

export type Account = { name: string; email: string; role: Role; hasPassword: boolean; googleLinked: boolean; facebookLinked: boolean };

export async function getAccount(session: StaffSession): Promise<Account> {
  const [row] = await withOrg(session.orgId, (tx) =>
    tx<{ name: string; email: string; role: Role; has_password: boolean; google_linked: boolean; facebook_linked: boolean }[]>`
      select name, email, role, password_hash is not null as has_password, google_sub is not null as google_linked, facebook_id is not null as facebook_linked
      from users where id = ${session.userId}`,
  );
  return { name: row.name, email: row.email, role: row.role, hasPassword: row.has_password, googleLinked: row.google_linked, facebookLinked: row.facebook_linked };
}
