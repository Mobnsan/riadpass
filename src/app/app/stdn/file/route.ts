import { type NextRequest, NextResponse } from "next/server";
import { currentUser, staffFromUser } from "@/lib/auth";
import { logStdnExport, parseGuestIds, stdnEntries } from "@/lib/staff";
import { buildStdnWorkbook, stdnFileName } from "@/lib/stdn";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = staffFromUser(await currentUser());
  if (!session) return NextResponse.redirect(new URL("/login", request.url));
  const ids = parseGuestIds(request.nextUrl.searchParams.get("ids"));
  const guests = await stdnEntries(session, ids);
  if (!guests.length) return NextResponse.redirect(new URL("/app/stdn?file=empty", request.url));
  await logStdnExport(session, "file", guests.map((g) => g.id));
  const name = stdnFileName(new Date());
  return new Response(buildStdnWorkbook(guests) as unknown as BodyInit, {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${name}"`,
      "cache-control": "no-store",
    },
  });
}
