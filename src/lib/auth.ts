import "server-only";
import bcrypt from "bcryptjs";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { query, withProperty } from "./db";
import type { GoogleIdentity } from "./google";

export type Role = "receptionist" | "manager";
export type StaffSession = { userId: string; propertyId: string; role: Role; name: string };

export const SESSION_COOKIE = "rp_session";
const MAX_AGE_SECONDS = 60 * 60 * 12;
const DUMMY_HASH = "$2b$10$3wZNMiy9.79N8IQo6TxZl.ppo2odV7hqhoqqzfvEmeg4CG17c2CJ2";

bcrypt.setRandomFallback((length) => Array.from(crypto.getRandomValues(new Uint8Array(length))));

export function secret(): Uint8Array {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
  return new TextEncoder().encode(value);
}

export async function createSessionToken(session: StaffSession): Promise<string> {
  return new SignJWT({ pid: session.propertyId, role: session.role, name: session.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(session.userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(secret());
}

export async function readSessionToken(token: string | undefined): Promise<StaffSession | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (typeof payload.sub !== "string" || typeof payload.pid !== "string") return null;
    if (payload.role !== "receptionist" && payload.role !== "manager") return null;
    return { userId: payload.sub, propertyId: payload.pid, role: payload.role, name: String(payload.name ?? "") };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<StaffSession | null> {
  const store = await cookies();
  return readSessionToken(store.get(SESSION_COOKIE)?.value);
}

export async function requireStaff(): Promise<StaffSession> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

export async function verifyCredentials(email: string, password: string): Promise<StaffSession | null> {
  const rows = await query(
    (sql) => sql<{ user_id: string; property_id: string; password_hash: string; role: Role; name: string }[]>`
      select * from find_user_for_login(${email.trim()})
    `,
  );
  const user = rows[0];
  const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
  if (!user?.password_hash || !ok) return null;
  return { userId: user.user_id, propertyId: user.property_id, role: user.role, name: user.name };
}

export function sessionCookieOptions() {
  return { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: MAX_AGE_SECONDS };
}

export async function signInWithGoogle(identity: GoogleIdentity): Promise<StaffSession | null> {
  const rows = await query(
    (sql) => sql<{ user_id: string; property_id: string; role: Role; name: string }[]>`
      select * from find_user_for_google(${identity.sub}, ${identity.email})
    `,
  );
  const user = rows[0];
  if (!user || user.role !== "manager") return null;
  return { userId: user.user_id, propertyId: user.property_id, role: user.role, name: user.name };
}

export type LinkResult = "linked" | "taken";

export async function linkGoogle(session: StaffSession, identity: GoogleIdentity): Promise<LinkResult> {
  try {
    await withProperty(session.propertyId, async (tx) => {
      await tx`update users set google_sub = ${identity.sub} where id = ${session.userId} and role = 'manager'`;
      await tx`
        insert into audit_log (property_id, user_id, action, target_type, target_id, detail)
        values (${session.propertyId}, ${session.userId}, 'google_linked', 'user', ${session.userId}, ${tx.json({ email: identity.email, how: "account page" })})`;
    });
    return "linked";
  } catch (error) {
    if ((error as { code?: string }).code === "23505") return "taken";
    throw error;
  }
}

export async function unlinkGoogle(session: StaffSession): Promise<boolean> {
  return withProperty(session.propertyId, async (tx) => {
    const rows = await tx`
      update users set google_sub = null
      where id = ${session.userId} and google_sub is not null and password_hash is not null
      returning id`;
    if (rows.length === 0) return false;
    await tx`
      insert into audit_log (property_id, user_id, action, target_type, target_id)
      values (${session.propertyId}, ${session.userId}, 'google_unlinked', 'user', ${session.userId})`;
    return true;
  });
}

export type Account = { name: string; email: string; role: Role; hasPassword: boolean; googleLinked: boolean };

export async function getAccount(session: StaffSession): Promise<Account> {
  const [row] = await withProperty(session.propertyId, (tx) =>
    tx<{ name: string; email: string; role: Role; has_password: boolean; google_linked: boolean }[]>`
      select name, email, role, password_hash is not null as has_password, google_sub is not null as google_linked
      from users where id = ${session.userId}`,
  );
  return { name: row.name, email: row.email, role: row.role, hasPassword: row.has_password, googleLinked: row.google_linked };
}

export async function startSession(session: StaffSession): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, await createSessionToken(session), sessionCookieOptions());
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}
