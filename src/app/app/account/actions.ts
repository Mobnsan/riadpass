"use server";

import { redirect } from "next/navigation";
import { requireStaff, unlinkGoogle } from "@/lib/auth";

export async function unlinkGoogleAction() {
  const session = await requireStaff();
  const done = await unlinkGoogle(session);
  redirect(`/app/account?google=${done ? "unlinked" : "unlink_blocked"}`);
}
