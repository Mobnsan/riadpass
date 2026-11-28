import { NextResponse, type NextRequest } from "next/server";
import { getSession, secret } from "@/lib/auth";
import { FLOW_COOKIE, flowCookieOptions, googleConfig, sealFlow, startGoogleFlow } from "@/lib/google";
import { appOrigin } from "@/lib/url";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const origin = await appOrigin();
  const config = googleConfig();
  const linking = request.nextUrl.searchParams.get("mode") === "link";
  if (!config) return NextResponse.redirect(`${origin}${linking ? "/app/account" : "/login"}?google=unavailable`);
  if (linking) {
    const session = await getSession();
    if (!session) return NextResponse.redirect(`${origin}/login`);
    if (session.role !== "manager") return NextResponse.redirect(`${origin}/app/account?google=managers_only`);
  }
  const { url, flow } = await startGoogleFlow(config.clientId, `${origin}/auth/google/callback`, linking ? "link" : "login");
  const response = NextResponse.redirect(url);
  response.headers.set("cache-control", "no-store");
  response.cookies.set(FLOW_COOKIE, await sealFlow(flow, secret()), flowCookieOptions());
  return response;
}
