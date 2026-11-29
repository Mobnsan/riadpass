import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { currentUser } from "@/lib/auth";
import { googleConfig } from "@/lib/google";
import { SignupForm } from "./SignupForm";

export const metadata: Metadata = { title: "Create your account" };
export const dynamic = "force-dynamic";

const NOTICES: Record<string, { tone: "n-info" | "n-bad"; text: string }> = {
  no_account: { tone: "n-info", text: "No RiadPass account uses that Google account yet. Create one now: it takes a minute." },
  email_taken: { tone: "n-bad", text: "An account already uses that Google email. Log in with your password, then connect Google from your account page." },
  cancelled: { tone: "n-bad", text: "Google sign-up was cancelled." },
  expired: { tone: "n-bad", text: "That took too long. Try again." },
  failed: { tone: "n-bad", text: "Google didn't confirm your account. Try again." },
  unavailable: { tone: "n-bad", text: "Google sign-up isn't set up on this site yet. Use your email instead." },
};

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  const user = await currentUser();
  if (user) redirect(user.orgId ? "/app" : "/welcome");
  const { google } = await searchParams;
  return (
    <AuthShell mode="signup" eyebrow="Free to start · no card" title="Bring your riad online." intro="Create your account, add your property, and your guests can check in from their phones today.">
      <SignupForm googleEnabled={googleConfig() !== null} notice={google ? NOTICES[google] : undefined} />
    </AuthShell>
  );
}
