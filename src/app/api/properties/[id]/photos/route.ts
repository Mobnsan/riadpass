import { type NextRequest, NextResponse } from "next/server";
import { currentUser, rateLimit, staffFromUser } from "@/lib/auth";
import { MAX_PHOTO_BYTES, uploadPhoto } from "@/lib/photos";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = staffFromUser(await currentUser());
  if (!session || session.role !== "manager") return NextResponse.json({ error: "Only managers can add photos." }, { status: 403 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Unknown property." }, { status: 404 });
  if (Number(request.headers.get("content-length") ?? 0) > MAX_PHOTO_BYTES + 20_000) {
    return NextResponse.json({ error: "Photos must be under 3 MB after resizing." }, { status: 413 });
  }
  if (!(await rateLimit(`photos:${session.userId}`, 60, 60 * 60))) {
    return NextResponse.json({ error: "Too many uploads. Try again in an hour." }, { status: 429 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "The upload didn't arrive. Try again." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof Blob)) return NextResponse.json({ error: "Choose a photo." }, { status: 400 });
  const result = await uploadPhoto(session, id, {
    bytes: new Uint8Array(await file.arrayBuffer()),
    width: Number(form.get("width")),
    height: Number(form.get("height")),
  });
  return result.ok ? NextResponse.json(result.photo, { status: 201 }) : NextResponse.json({ error: result.error }, { status: 422 });
}
