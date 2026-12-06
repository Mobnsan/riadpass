import { NextResponse, type NextRequest } from "next/server";
import { currentUser, secret } from "@/lib/auth";
import { FACEBOOK_COOKIE, facebookConfig, facebookCookieOptions, startFacebookFlow } from "@/lib/facebook";
import { googleRedirectOrigin, relayState } from "@/lib/forwarded";
import { type FlowMode, sealFlow } from "@/lib/google";
import { appOrigin } from "@/lib/url";

export const dynamic = "force-dynamic";

const BACK: Record<FlowMode, string> = { login: "/login", link: "/app/account", signup: "/signup", reset: "/forgot" };

export async function GET(request: NextRequest) {
  const origin = await appOrigin();
  const asked = request.nextUrl.searchParams.get("mode");
  const mode: FlowMode = asked === "link" || asked === "signup" ? asked : "login";
  const config = facebookConfig();
  if (!config) return NextResponse.redirect(`${origin}${BACK[mode]}?facebook=unavailable`);
  if (mode === "link") {
    const user = await currentUser();
    if (!user) return NextResponse.redirect(`${origin}/login`);
    if (user.role !== "manager" || !user.orgId) return NextResponse.redirect(`${origin}/app/account?facebook=managers_only`);
  }
  const { url, flow } = await startFacebookFlow(config.appId, `${googleRedirectOrigin(origin)}/auth/facebook/callback`, mode, request.nextUrl.searchParams.get("remember") !== "0", (state) => relayState(origin, state));
  const response = NextResponse.redirect(url);
  response.headers.set("cache-control", "no-store");
  response.cookies.set(FACEBOOK_COOKIE, await sealFlow(flow, secret()), facebookCookieOptions());
  return response;
}
