import "server-only";
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey, SignJWT } from "jose";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_KEYS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];
const FLOW_SECONDS = 600;

export const FLOW_COOKIE = "rp_google";

export type GoogleConfig = { clientId: string; clientSecret: string };
export type FlowMode = "login" | "link" | "signup" | "reset";
export type GoogleFlow = { state: string; nonce: string; verifier: string; mode: FlowMode; remember: boolean };
export type GoogleIdentity = { sub: string; email: string; name: string };

export function googleConfig(): GoogleConfig | null {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

function base64url(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomToken(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function codeChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}

export async function startGoogleFlow(clientId: string, redirectUri: string, mode: FlowMode, remember = true, statePrefix: (state: string) => string = (x) => x): Promise<{ url: string; flow: GoogleFlow }> {
  const flow: GoogleFlow = { state: statePrefix(randomToken()), nonce: randomToken(), verifier: randomToken(), mode, remember };
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: flow.state,
    nonce: flow.nonce,
    code_challenge: await codeChallenge(flow.verifier),
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return { url: `${AUTH_URL}?${params}`, flow };
}

export async function sealFlow(flow: GoogleFlow, key: Uint8Array): Promise<string> {
  return new SignJWT({ ...flow }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(`${FLOW_SECONDS}s`).sign(key);
}

export async function openFlow(token: string | undefined, key: Uint8Array): Promise<GoogleFlow | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    const { state, nonce, verifier, mode, remember } = payload;
    if (typeof state !== "string" || typeof nonce !== "string" || typeof verifier !== "string") return null;
    if (mode !== "login" && mode !== "link" && mode !== "signup" && mode !== "reset") return null;
    return { state, nonce, verifier, mode, remember: remember !== false };
  } catch {
    return null;
  }
}

export function flowCookieOptions(maxAge = FLOW_SECONDS) {
  return { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/auth/google", maxAge };
}

export async function exchangeCode(config: GoogleConfig, code: string, verifier: string, redirectUri: string): Promise<string> {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
  });
  if (!response.ok) throw new Error(`Google token exchange failed with ${response.status}`);
  const body = (await response.json()) as { id_token?: unknown };
  if (typeof body.id_token !== "string") throw new Error("Google returned no ID token");
  return body.id_token;
}

export async function verifyGoogleIdToken(
  idToken: string,
  options: { clientId: string; nonce: string; keys?: JWTVerifyGetKey },
): Promise<GoogleIdentity> {
  const { payload } = await jwtVerify(idToken, options.keys ?? GOOGLE_KEYS, {
    issuer: ISSUERS,
    audience: options.clientId,
    algorithms: ["RS256"],
  });
  if (payload.nonce !== options.nonce) throw new Error("Google sign-in nonce does not match");
  if (typeof payload.sub !== "string" || !payload.sub) throw new Error("Google sign-in has no subject");
  if (typeof payload.email !== "string" || payload.email_verified !== true) throw new Error("Google email is not verified");
  return { sub: payload.sub, email: payload.email.toLowerCase(), name: typeof payload.name === "string" ? payload.name : "" };
}
