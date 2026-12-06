import { NextResponse, type NextRequest } from "next/server";
import { currentUser, secret } from "@/lib/auth";
import { FLOW_COOKIE, flowCookieOptions, type FlowMode, googleConfig, sealFlow, startGoogleFlow } from "@/lib/google";
import { googleRedirectOrigin, relayState } from "@/lib/forwarded";
import { appOrigin } from "@/lib/url";

export const dynamic = "force-dynamic";

const BACK: Record<FlowMode, string> = { login: "/login", link: "/app/account", signup: "/signup", reset: "/forgot" };

export async function GET(request: NextRequest) {
  const origin = await appOrigin();
  const asked = request.nextUrl.searchParams.get("mode");
  const mode: FlowMode = asked === "link" || asked === "signup" || asked === "reset" ? asked : "login";
  const config = googleConfig();
  if (!config) return NextResponse.redirect(`${origin}${BACK[mode]}?google=unavailable`);
  if (mode === "link") {
    const user = await currentUser();
    if (!user) return NextResponse.redirect(`${origin}/login`);
    if (user.role !== "manager" || !user.orgId) return NextResponse.redirect(`${origin}/app/account?google=managers_only`);
  }
  const { url, flow } = await startGoogleFlow(config.clientId, `${googleRedirectOrigin(origin)}/auth/google/callback`, mode, request.nextUrl.searchParams.get("remember") !== "0", (state) => relayState(origin, state));
  const response = NextResponse.redirect(url);
  response.headers.set("cache-control", "no-store");
  response.cookies.set(FLOW_COOKIE, await sealFlow(flow, secret()), flowCookieOptions());
  return response;
}
