import { NextResponse, type NextRequest } from "next/server";
import { createSessionToken, getSession, linkGoogle, secret, SESSION_COOKIE, sessionCookieOptions, signInWithGoogle } from "@/lib/auth";
import { exchangeCode, FLOW_COOKIE, flowCookieOptions, type GoogleIdentity, googleConfig, openFlow, verifyGoogleIdToken } from "@/lib/google";
import { appOrigin } from "@/lib/url";

export const dynamic = "force-dynamic";

function redirectTo(url: string): NextResponse {
  const response = NextResponse.redirect(url);
  response.headers.set("cache-control", "no-store");
  response.cookies.set(FLOW_COOKIE, "", flowCookieOptions(0));
  return response;
}

export async function GET(request: NextRequest) {
  const origin = await appOrigin();
  const params = request.nextUrl.searchParams;
  const flow = await openFlow(request.cookies.get(FLOW_COOKIE)?.value, secret());
  const back = flow?.mode === "link" ? "/app/account" : "/login";
  const fail = (reason: string) => redirectTo(`${origin}${back}?google=${reason}`);

  const config = googleConfig();
  if (!config) return fail("unavailable");
  if (!flow || !params.get("state") || params.get("state") !== flow.state) return fail("expired");
  if (params.get("error")) return fail("cancelled");
  const code = params.get("code");
  if (!code) return fail("failed");

  let identity: GoogleIdentity;
  try {
    const idToken = await exchangeCode(config, code, flow.verifier, `${origin}/auth/google/callback`);
    identity = await verifyGoogleIdToken(idToken, { clientId: config.clientId, nonce: flow.nonce });
  } catch (error) {
    console.error("Google sign-in failed", error instanceof Error ? error.message : error);
    return fail("failed");
  }

  if (flow.mode === "link") {
    const session = await getSession();
    if (!session) return redirectTo(`${origin}/login`);
    if (session.role !== "manager") return fail("managers_only");
    const result = await linkGoogle(session, identity);
    return redirectTo(`${origin}/app/account?google=${result}`);
  }

  const session = await signInWithGoogle(identity);
  if (!session) return fail("no_account");
  const response = redirectTo(`${origin}/app`);
  response.cookies.set(SESSION_COOKIE, await createSessionToken(session), sessionCookieOptions());
  return response;
}
