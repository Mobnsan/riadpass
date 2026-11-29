import { type NextRequest, NextResponse } from "next/server";
import { PHOTO_KEY, readPhoto } from "@/lib/photos";

export const dynamic = "force-dynamic";

const CACHE = "public, max-age=31536000, immutable";

export async function GET(request: NextRequest, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join("/");
  if (!PHOTO_KEY.test(key)) return new NextResponse("Not found", { status: 404 });

  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  const cacheKey = new Request(new URL(`/media/${key}`, request.url).toString());
  const hit = await cache?.match(cacheKey).catch(() => undefined);
  if (hit) return hit;

  const stored = await readPhoto(key);
  if (!stored.ok || !stored.body) return new NextResponse("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  const response = new Response(stored.body, {
    headers: {
      "content-type": stored.headers.get("content-type") ?? "image/webp",
      "cache-control": CACHE,
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'",
    },
  });
  if (cache) await cache.put(cacheKey, response.clone()).catch(() => undefined);
  return response;
}
