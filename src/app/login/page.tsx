import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { currentUser } from "@/lib/auth";
import { facebookConfig } from "@/lib/facebook";
import { googleConfig } from "@/lib/google";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Log in" };
export const dynamic = "force-dynamic";

const GOOGLE_ERRORS: Record<string, string> = {
  cancelled: "Google sign-in was cancelled.",
  expired: "That took too long. Try again.",
  failed: "Google didn't confirm your account. Try again.",
  unavailable: "Google sign-in isn't set up on this site yet.",
  email_taken: "An account already uses that email. Log in the way you did before, then connect Google from your account page.",
  staff_account: "That email belongs to a receptionist account. Receptionists log in below with the email and password their manager gave them.",
  unverified: "An account already uses that email but it isn't confirmed yet. Log in below with your email and password, confirm the code we email you, then connect Google from your account page.",
};

const FACEBOOK_ERRORS: Record<string, string> = {
  cancelled: "Facebook sign-in was cancelled.",
  expired: "That took too long. Try again.",
  failed: "Facebook didn't confirm your account. Try again.",
  unavailable: "Facebook sign-in isn't set up on this site yet.",
  email_taken: "An account already uses the email of that Facebook account. Log in the way you did before, then connect Facebook from your account page.",
  staff_account: "That email belongs to a receptionist account. Receptionists log in below with the email and password their manager gave them.",
  unverified: "An account already uses that email but it isn't confirmed yet. Log in below with your email and password, confirm the code we email you, then connect Facebook from your account page.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ google?: string; facebook?: string; deleted?: string }> }) {
  if (await currentUser()) redirect("/app");
  const { google, facebook, deleted } = await searchParams;
  return (
    <AuthShell mode="login" eyebrow="Welcome back" title="Good to see you again." intro="Managers continue with Google or Facebook. Receptionists log in with the email and password their manager gave them.">
      {deleted && <div className="note n-info mb-3" role="status" data-testid="account-deleted">Your account and its data have been deleted.</div>}
      <LoginForm googleEnabled={googleConfig() !== null} facebookEnabled={facebookConfig() !== null} googleError={google ? GOOGLE_ERRORS[google] : facebook ? FACEBOOK_ERRORS[facebook] : undefined} />
    </AuthShell>
  );
}
