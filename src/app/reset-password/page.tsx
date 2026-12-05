import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { RESET_COOKIE, readResetToken } from "@/lib/auth";
import { ResetForm } from "./ResetForm";

export const metadata: Metadata = { title: "Choose a new password" };
export const dynamic = "force-dynamic";

export default async function ResetPasswordPage() {
  const reset = await readResetToken((await cookies()).get(RESET_COOKIE)?.value);
  if (!reset) redirect("/forgot?google=reset_expired");
  return (
    <AuthShell mode="login" eyebrow={reset.how === "email" ? "Verified by email" : "Verified with Google"} title="Choose a new password." intro={`For ${reset.email}. You have 10 minutes.`}>
      <ResetForm />
    </AuthShell>
  );
}
