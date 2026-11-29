import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/auth";
import { resolveLink, submitCheckin } from "@/lib/checkin";
import { submissionSchema } from "@/lib/domain";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 2_000_000;

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BODY_BYTES) return NextResponse.json({ error: "invalid" }, { status: 413 });

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }

  const parsed = submissionSchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "invalid", issues: parsed.error.issues.map((i) => i.path.join(".")) }, { status: 422 });

  const state = await resolveLink(token);
  const user = await currentUser();
  const viaReception = state.kind === "ok" && !!user && !user.suspended && user.propertyId === state.property.id;
  const ip = request.headers.get("cf-connecting-ip") ?? (request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown");

  const result = await submitCheckin(token, parsed.data, { ip, viaReception });
  if (result.ok) return NextResponse.json({ reference: result.reference }, { status: 201 });

  const status = { not_found: 404, expired: 410, revoked: 410, used: 409, rate_limited: 429, paused: 423 }[result.error];
  return NextResponse.json({ error: result.error }, { status });
}
