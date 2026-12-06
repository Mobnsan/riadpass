import "server-only";
import { codeChallenge, type FlowMode, type GoogleFlow } from "./google";

const GRAPH = "https://graph.facebook.com/v24.0";
const DIALOG = "https://www.facebook.com/v24.0/dialog/oauth";

export const FACEBOOK_COOKIE = "rp_facebook";

export function facebookCookieOptions(maxAge = 600) {
  return { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/auth/facebook", maxAge };
}

export type FacebookConfig = { appId: string; appSecret: string };
export type FacebookIdentity = { id: string; email: string | null; name: string };

export function facebookConfig(): FacebookConfig | null {
  const appId = process.env.FACEBOOK_APP_ID;
  const appSecret = process.env.FACEBOOK_APP_SECRET;
  return appId && appSecret ? { appId, appSecret } : null;
}

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function startFacebookFlow(appId: string, redirectUri: string, mode: FlowMode, remember: boolean, statePrefix: (state: string) => string): Promise<{ url: string; flow: GoogleFlow }> {
  const flow: GoogleFlow = { state: statePrefix(randomToken()), nonce: randomToken(), verifier: randomToken(), mode, remember };
  const params = new URLSearchParams({
    client_id: appId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "public_profile,email",
    state: flow.state,
    code_challenge: await codeChallenge(flow.verifier),
    code_challenge_method: "S256",
  });
  return { url: `${DIALOG}?${params}`, flow };
}

async function proof(token: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(token));
  return Array.from(new Uint8Array(mac), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function facebookIdentity(config: FacebookConfig, code: string, verifier: string, redirectUri: string): Promise<FacebookIdentity> {
  const exchange = await fetch(
    `${GRAPH}/oauth/access_token?${new URLSearchParams({ client_id: config.appId, client_secret: config.appSecret, redirect_uri: redirectUri, code, code_verifier: verifier })}`,
    { signal: AbortSignal.timeout(10000) },
  );
  if (!exchange.ok) throw new Error(`Facebook token exchange failed with ${exchange.status}`);
  const { access_token: token } = (await exchange.json()) as { access_token?: unknown };
  if (typeof token !== "string") throw new Error("Facebook returned no access token");
  const me = await fetch(`${GRAPH}/me?${new URLSearchParams({ fields: "id,name,email", access_token: token, appsecret_proof: await proof(token, config.appSecret) })}`, {
    signal: AbortSignal.timeout(10000),
  });
  if (!me.ok) throw new Error(`Facebook profile request failed with ${me.status}`);
  const body = (await me.json()) as { id?: unknown; name?: unknown; email?: unknown };
  if (typeof body.id !== "string" || !body.id) throw new Error("Facebook returned no account id");
  return {
    id: body.id,
    name: typeof body.name === "string" ? body.name : "",
    email: typeof body.email === "string" && body.email.includes("@") ? body.email.toLowerCase() : null,
  };
}
