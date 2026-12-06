import { NextResponse, type NextRequest } from "next/server";
import { readSessionToken, REFRESH_COOKIE, refreshCookieOptions, refreshSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";

function cookieHeader(request: NextRequest, changes: Record<string, string | null>): Headers {
  const kept = (request.headers.get("cookie") ?? "")
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part && !(part.split("=")[0].trim() in changes));
  for (const [name, value] of Object.entries(changes)) if (value !== null) kept.push(`${name}=${value}`);
  const headers = new Headers(request.headers);
  if (kept.length) headers.set("cookie", kept.join("; "));
  else headers.delete("cookie");
  return headers;
}

const SECURITY_HEADERS: Record<string, string> = {
  "strict-transport-security": "max-age=31536000",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "content-security-policy": "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(self), microphone=(), geolocation=(), payment=(), usb=()",
};

function secured(response: NextResponse): NextResponse {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) if (!response.headers.has(name)) response.headers.set(name, value);
  return response;
}

export async function middleware(request: NextRequest) {
  return secured(await handle(request));
}

async function handle(request: NextRequest): Promise<NextResponse> {
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refresh) return NextResponse.next();
  if (await readSessionToken(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();

  const refreshed = await refreshSession(refresh).catch(() => undefined);
  if (refreshed === undefined) return NextResponse.next();
  if (refreshed === null) {
    const response = NextResponse.next({ request: { headers: cookieHeader(request, { [REFRESH_COOKIE]: null, [SESSION_COOKIE]: null }) } });
    response.cookies.set(REFRESH_COOKIE, "", { path: "/", maxAge: 0 });
    response.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
    return response;
  }

  const changes: Record<string, string> = { [SESSION_COOKIE]: refreshed.access };
  if (refreshed.refresh) changes[REFRESH_COOKIE] = refreshed.refresh;
  const response = NextResponse.next({ request: { headers: cookieHeader(request, changes) } });
  response.headers.set("cache-control", "private, no-store");
  response.cookies.set(SESSION_COOKIE, refreshed.access, sessionCookieOptions());
  if (refreshed.refresh) response.cookies.set(REFRESH_COOKIE, refreshed.refresh, refreshCookieOptions(refreshed.persistent));
  return response;
}

export const config = {
  matcher: ["/((?!_next/|photos/|brand/|icon\\.svg|favicon\\.ico|media/).*)"],
};
