import { NextResponse, type NextRequest } from "next/server";

export function GET(request: NextRequest) {
  const out: Record<string, string> = {};
  for (const [k, v] of request.headers) {
    if (!/^(cf-|x-|forwarded|true-client)/.test(k) || k === "cf-access-jwt-assertion") continue;
    out[k] = v.replace(/\b(\d+)\.(\d+)\.\d+\.\d+\b/g, "$1.$2.x.x").replace(/\b([0-9a-f]{1,4}):([0-9a-f]{1,4}):[0-9a-f:]+/gi, "$1:$2:…");
  }
  return NextResponse.json(out, { headers: { "cache-control": "no-store" } });
}
