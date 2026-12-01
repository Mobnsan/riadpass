import { NextResponse, type NextRequest } from "next/server";
import { readSessionToken, REFRESH_COOKIE, refreshCookieOptions, refreshSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";

function cookieHeader(request: NextRequest, changes: Record<string, string | null>): Headers {
  const jar = new Map(request.cookies.getAll().map((c) => [c.name, c.value]));
  for (const [name, value] of Object.entries(changes)) {
    if (value === null) jar.delete(name);
    else jar.set(name, value);
  }
  const headers = new Headers(request.headers);
  const serialized = Array.from(jar, ([name, value]) => `${name}=${value}`).join("; ");
  if (serialized) headers.set("cookie", serialized);
  else headers.delete("cookie");
  return headers;
}

export async function middleware(request: NextRequest) {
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
