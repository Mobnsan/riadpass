import "server-only";
import { jwtVerify, SignJWT } from "jose";
import { secret } from "./auth";

export const CODE_COOKIE = "rp_reset_code";
const CODE_COOKIE_SECONDS = 15 * 60;

export function codeCookieOptions(maxAge = CODE_COOKIE_SECONDS) {
  return { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge };
}

export async function createCodePass(email: string, userId: string | null): Promise<string> {
  return new SignJWT({ purpose: "reset-code", email, uid: userId ?? "" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${CODE_COOKIE_SECONDS}s`)
    .sign(secret());
}

export async function readCodePass(token: string | undefined): Promise<{ email: string; userId: string | null } | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (payload.purpose !== "reset-code" || typeof payload.email !== "string" || typeof payload.uid !== "string") return null;
    return { email: payload.email, userId: payload.uid || null };
  } catch {
    return null;
  }
}
