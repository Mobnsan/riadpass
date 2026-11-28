import "server-only";
import bcrypt from "bcryptjs";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { query } from "./db";

export type Role = "receptionist" | "manager";
export type StaffSession = { userId: string; propertyId: string; role: Role; name: string };

const COOKIE = "rp_session";
const MAX_AGE_SECONDS = 60 * 60 * 12;
const DUMMY_HASH = "$2b$10$3wZNMiy9.79N8IQo6TxZl.ppo2odV7hqhoqqzfvEmeg4CG17c2CJ2";

bcrypt.setRandomFallback((length) => Array.from(crypto.getRandomValues(new Uint8Array(length))));

function secret(): Uint8Array {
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
  return readSessionToken(store.get(COOKIE)?.value);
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
  const hash = user?.password_hash ?? DUMMY_HASH;
  const ok = await bcrypt.compare(password, hash);
  if (!user || !ok) return null;
  return { userId: user.user_id, propertyId: user.property_id, role: user.role, name: user.name };
}

export async function startSession(session: StaffSession): Promise<void> {
  const store = await cookies();
  store.set(COOKIE, await createSessionToken(session), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE);
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}
