import { NextResponse, type NextRequest } from "next/server";
import { REFRESH_COOKIE, revokeRefreshToken, SESSION_COOKIE } from "@/lib/auth";
import { appOrigin } from "@/lib/url";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  if (refresh) await revokeRefreshToken(refresh);
  const response = NextResponse.redirect(`${await appOrigin()}/login`);
  response.headers.set("cache-control", "no-store");
  response.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  response.cookies.set(REFRESH_COOKIE, "", { path: "/", maxAge: 0 });
  return response;
}
