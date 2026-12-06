import { NextResponse, type NextRequest } from "next/server";
import { createResetToken, currentUser, issueSessionCookies, RESET_COOKIE, REFRESH_COOKIE, resetCookieOptions, linkGoogle, secret, signInWithGoogle, socialConflictKind, signUpWithGoogle, type TokenSession } from "@/lib/auth";
import { exchangeCode, FLOW_COOKIE, flowCookieOptions, type FlowMode, type GoogleIdentity, googleConfig, openFlow, verifyGoogleIdToken } from "@/lib/google";
import { googleRedirectOrigin, relayTarget } from "@/lib/forwarded";
import { appOrigin } from "@/lib/url";

export const dynamic = "force-dynamic";

const BACK: Record<FlowMode, string> = { login: "/login", link: "/app/account", signup: "/signup", reset: "/forgot" };

function redirectTo(url: string): NextResponse {
  const response = NextResponse.redirect(url);
  response.headers.set("cache-control", "no-store");
  response.cookies.set(FLOW_COOKIE, "", flowCookieOptions(0));
  return response;
}

async function signedIn(request: NextRequest, origin: string, session: TokenSession, to: string, persistent = true): Promise<NextResponse> {
  const response = redirectTo(`${origin}${to}`);
  for (const c of await issueSessionCookies(session, { persistent, replacing: request.cookies.get(REFRESH_COOKIE)?.value })) response.cookies.set(c.name, c.value, c.options);
  return response;
}

export async function GET(request: NextRequest) {
  const origin = await appOrigin();
  const params = request.nextUrl.searchParams;
  const flowCookie = request.cookies.get(FLOW_COOKIE)?.value;
  const relayHost = relayTarget(params.get("state"));
  if (!flowCookie && relayHost && new URL(origin).host !== relayHost) {
    const response = NextResponse.redirect(`https://${relayHost}/auth/google/callback?${params}`);
    response.headers.set("cache-control", "no-store");
    response.headers.set("referrer-policy", "no-referrer");
    return response;
  }
  const flow = await openFlow(flowCookie, secret());
  const back = BACK[flow?.mode ?? "login"];
  const fail = (reason: string, to = back) => redirectTo(`${origin}${to}?google=${reason}`);

  const config = googleConfig();
  if (!config) return fail("unavailable");
  if (!flow || !params.get("state") || params.get("state") !== flow.state) return fail("expired");
  if (params.get("error")) return fail("cancelled");
  const code = params.get("code");
  if (!code) return fail("failed");

  let identity: GoogleIdentity;
  try {
    const idToken = await exchangeCode(config, code, flow.verifier, `${googleRedirectOrigin(origin)}/auth/google/callback`);
    identity = await verifyGoogleIdToken(idToken, { clientId: config.clientId, nonce: flow.nonce });
  } catch (error) {
    console.error("Google sign-in failed", error instanceof Error ? error.message : error);
    return fail("failed");
  }

  if (flow.mode === "reset") {
    const token = await createResetToken(identity.email);
    if (!token) return fail("no_account");
    const response = redirectTo(`${origin}/reset-password`);
    response.cookies.set(RESET_COOKIE, token, resetCookieOptions());
    return response;
  }

  if (flow.mode === "link") {
    const user = await currentUser();
    if (!user) return redirectTo(`${origin}/login`);
    if (user.role !== "manager" || !user.orgId) return fail("managers_only");
    const result = await linkGoogle({ userId: user.userId, orgId: user.orgId }, identity);
    return redirectTo(`${origin}/app/account?google=${result}`);
  }

  const existing = await signInWithGoogle(identity);
  if (existing) return signedIn(request, origin, existing, "/app", flow.remember);

  const created = await signUpWithGoogle(identity);
  if (created.kind === "email_taken") {
    const raced = await signInWithGoogle(identity);
    if (raced) return signedIn(request, origin, raced, "/app", flow.remember);
    return fail(await socialConflictKind(identity.email ?? ""));
  }
  return signedIn(request, origin, created.session, "/welcome");
}
