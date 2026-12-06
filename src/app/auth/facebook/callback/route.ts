import { NextResponse, type NextRequest } from "next/server";
import { currentUser, issueSessionCookies, linkFacebook, REFRESH_COOKIE, secret, signInWithFacebook, socialConflictKind, signUpWithFacebook, type TokenSession } from "@/lib/auth";
import { FACEBOOK_COOKIE, facebookConfig, facebookCookieOptions, type FacebookIdentity, facebookIdentity } from "@/lib/facebook";
import { googleRedirectOrigin, relayTarget } from "@/lib/forwarded";
import { type FlowMode, openFlow } from "@/lib/google";
import { appOrigin } from "@/lib/url";

export const dynamic = "force-dynamic";

const BACK: Record<FlowMode, string> = { login: "/login", link: "/app/account", signup: "/signup", reset: "/forgot" };

function redirectTo(url: string): NextResponse {
  const response = NextResponse.redirect(url);
  response.headers.set("cache-control", "no-store");
  response.cookies.set(FACEBOOK_COOKIE, "", facebookCookieOptions(0));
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
  const flowCookie = request.cookies.get(FACEBOOK_COOKIE)?.value;
  const relayHost = relayTarget(params.get("state"));
  if (!flowCookie && relayHost && new URL(origin).host !== relayHost) {
    const response = NextResponse.redirect(`https://${relayHost}/auth/facebook/callback?${params}`);
    response.headers.set("cache-control", "no-store");
    response.headers.set("referrer-policy", "no-referrer");
    return response;
  }
  const flow = await openFlow(flowCookie, secret());
  const back = BACK[flow?.mode ?? "login"];
  const fail = (reason: string, to = back) => redirectTo(`${origin}${to}?facebook=${reason}`);

  const config = facebookConfig();
  if (!config) return fail("unavailable");
  if (!flow || !params.get("state") || params.get("state") !== flow.state) return fail("expired");
  if (params.get("error")) return fail("cancelled");
  const code = params.get("code");
  if (!code) return fail("failed");

  let identity: FacebookIdentity;
  try {
    identity = await facebookIdentity(config, code, flow.verifier, `${googleRedirectOrigin(origin)}/auth/facebook/callback`);
  } catch (error) {
    console.error("Facebook sign-in failed", error instanceof Error ? error.message : error);
    return fail("failed");
  }

  if (flow.mode === "link") {
    const user = await currentUser();
    if (!user) return redirectTo(`${origin}/login`);
    if (user.role !== "manager" || !user.orgId) return fail("managers_only");
    const result = await linkFacebook({ userId: user.userId, orgId: user.orgId }, identity);
    return redirectTo(`${origin}/app/account?facebook=${result}`);
  }

  const existing = await signInWithFacebook(identity);
  if (existing) return signedIn(request, origin, existing, "/app", flow.remember);

  const created = await signUpWithFacebook(identity);
  if (created.kind === "no_email") return fail("no_email", "/signup");
  if (created.kind === "email_taken") {
    const raced = await signInWithFacebook(identity);
    if (raced) return signedIn(request, origin, raced, "/app", flow.remember);
    return fail(await socialConflictKind(identity.email ?? ""), "/login");
  }
  return signedIn(request, origin, created.session, "/welcome");
}
