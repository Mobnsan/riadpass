import { NextResponse, type NextRequest } from "next/server";
import { rateLimit } from "@/lib/auth";
import { flattenGuestDict, isWorldLanguage } from "@/lib/machine-dict";
import { machineTranslation } from "@/lib/translate";
import { staffSourceStrings } from "@/lib/ui-lang";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: Promise<{ scope: string; lang: string }> }) {
  const { scope, lang } = await params;
  if ((scope !== "guest" && scope !== "staff") || !isWorldLanguage(lang)) return NextResponse.json({ error: "unsupported" }, { status: 404 });
  const ip = request.headers.get("cf-connecting-ip") ?? (request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown");
  if (!(await rateLimit(`i18n:${ip}`, 40, 3600))) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const strings = await machineTranslation(scope, lang, scope === "guest" ? flattenGuestDict() : staffSourceStrings());
  if (!strings) return NextResponse.json({ lang, strings: null, error: "unavailable" }, { headers: { "cache-control": "no-store" } });
  return NextResponse.json({ lang, strings }, { headers: { "cache-control": "public, max-age=3600" } });
}
