import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { currentUser, passwordSignupEnabled } from "@/lib/auth";
import { facebookConfig } from "@/lib/facebook";
import { googleConfig } from "@/lib/google";
import { SignupForm } from "./SignupForm";

export const metadata: Metadata = { title: "Create your account" };
export const dynamic = "force-dynamic";

const NOTICES: Record<string, { tone: "n-info" | "n-bad"; text: string }> = {
  no_account: { tone: "n-info", text: "No RiadPass account uses that Google account yet. Create one now: it takes a minute." },
  email_taken: { tone: "n-bad", text: "An account already uses that email. Log in the way you did before, then connect Google or Facebook from your account page." },
  no_email: { tone: "n-bad", text: "Your Facebook account didn't share an email address. Allow the email when Facebook asks, or continue with Google." },
  staff_account: { tone: "n-bad", text: "That email belongs to a receptionist account. Receptionists don't sign up: log in with the email and password your manager gave you." },
  unverified: { tone: "n-bad", text: "An account already uses that email but it isn't confirmed yet. Log in with your email and password and confirm the code we email you." },
  cancelled: { tone: "n-bad", text: "Google sign-up was cancelled." },
  expired: { tone: "n-bad", text: "That took too long. Try again." },
  failed: { tone: "n-bad", text: "Google didn't confirm your account. Try again." },
  unavailable: { tone: "n-bad", text: "That sign-up option isn't set up on this site yet. Try the other one." },
};

const FACEBOOK_NOTICES: Record<string, { tone: "n-info" | "n-bad"; text: string }> = {
  ...NOTICES,
  no_account: { tone: "n-info", text: "No RiadPass account uses that Facebook account yet. Create one now: it takes a minute." },
  cancelled: { tone: "n-bad", text: "Facebook sign-up was cancelled." },
  failed: { tone: "n-bad", text: "Facebook didn't confirm your account. Try again." },
};

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ google?: string; facebook?: string }> }) {
  const user = await currentUser();
  if (user) redirect(user.orgId ? "/app" : "/welcome");
  const { google, facebook } = await searchParams;
  const notice = google ? NOTICES[google] : facebook ? FACEBOOK_NOTICES[facebook] : undefined;
  return (
    <AuthShell mode="signup" eyebrow="Free to start · no card" title="Bring your riad online." intro="Managers sign up with Google or Facebook in one tap, then add their property. Guests can check in from their phones today.">
      <SignupForm googleEnabled={googleConfig() !== null} facebookEnabled={facebookConfig() !== null} passwordEnabled={passwordSignupEnabled()} notice={notice} />
    </AuthShell>
  );
}
