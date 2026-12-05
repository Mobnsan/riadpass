import "server-only";
import { headers } from "next/headers";
import { trustedForwardedHost } from "./forwarded";

export async function appOrigin(): Promise<string> {
  const h = await headers();
  const forwarded = trustedForwardedHost(h.get("x-forwarded-host"));
  if (forwarded) return `https://${forwarded}`;
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const host = h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
