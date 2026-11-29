import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { GoogleMark, Icon } from "@/components/icons";
import { googleConfig } from "@/lib/google";

export const metadata: Metadata = { title: "Reset your password" };
export const dynamic = "force-dynamic";

const NOTICES: Record<string, string> = {
  no_account: "No RiadPass account uses that Google email. Try another Google account, or follow the steps below.",
  cancelled: "Google verification was cancelled.",
  expired: "That took too long. Try again.",
  failed: "Google didn't confirm your account. Try again.",
  unavailable: "Google verification isn't set up on this site yet.",
  reset_expired: "Your reset session ran out. Verify with Google again.",
};

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  const { google } = await searchParams;
  const notice = google ? NOTICES[google] : undefined;
  const googleReady = googleConfig() !== null;
  return (
    <AuthShell mode="login" eyebrow="Forgot your password" title="Let's get you back in." intro="Choose the option that matches your account.">
      <div className="auth-card">
        {notice && <div className="note n-bad" role="alert" data-testid="forgot-notice"><Icon name="alert" />{notice}</div>}

        <section className="card flex flex-col gap-3">
          <h2 className="h2 text-[17px]">Your email is a Gmail or Google address</h2>
          <p className="text-[13.5px] muted">Prove it&apos;s you with Google, then choose a new password. Nothing is sent by email.</p>
          {googleReady ? (
            <a href="/auth/google?mode=reset" className="btn btn-lg btn-block" data-testid="google-reset"><GoogleMark />Verify with Google</a>
          ) : (
            <p className="note n-warn"><Icon name="info" />Google verification isn&apos;t available on this site yet.</p>
          )}
        </section>

        <section className="card flex flex-col gap-2">
          <h2 className="h2 text-[17px]">You&apos;re a receptionist</h2>
          <p className="text-[13.5px] muted">Ask your manager. In RiadPass they open <b>Team</b>, choose your name and press <b>Reset password</b>. They&apos;ll give you a temporary password and you choose your own when you log in.</p>
        </section>

        <section className="card flex flex-col gap-2">
          <h2 className="h2 text-[17px]">You&apos;re a manager without a Google address</h2>
          <p className="text-[13.5px] muted">Contact RiadPass support. After checking it&apos;s really you, we&apos;ll give you a temporary password.</p>
        </section>

        <Link href="/login" className="btn btn-block">Back to log in</Link>
      </div>
    </AuthShell>
  );
}
