import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { GoogleMark, Icon } from "@/components/icons";
import { googleConfig } from "@/lib/google";
import { mailReady } from "@/lib/mailer";
import { EmailCodeForm } from "./EmailCodeForm";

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

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ google?: string; code?: string }> }) {
  const { google, code } = await searchParams;
  const notice = google ? NOTICES[google] : code === "expired" ? "Your code session ran out. Ask for a new code." : undefined;
  const googleReady = googleConfig() !== null;
  const emailReady = mailReady();
  return (
    <AuthShell mode="login" eyebrow="Forgot your password" title="Let's get you back in." intro="Choose the option that matches your account.">
      <div className="auth-card">
        {notice && <div className="note n-bad" role="alert" data-testid="forgot-notice"><Icon name="alert" />{notice}</div>}

        <section className="card flex flex-col gap-2">
          <h2 className="h2 text-[17px]">You signed up with Google or Facebook</h2>
          <p className="text-[13.5px] muted">You don&apos;t need a password. Go back and press <b>Continue with Google</b> or <b>Continue with Facebook</b>, with the account you signed up with.</p>
          <Link href="/login" className="btn btn-sm self-start">Back to log in</Link>
        </section>

        {emailReady && (
          <section className="card flex flex-col gap-3">
            <h2 className="h2 text-[17px]">You signed up with an email and password</h2>
            <p className="text-[13.5px] muted">We email you a 6-digit code. Type it here, then choose a new password.</p>
            <EmailCodeForm />
          </section>
        )}

        <section className="card flex flex-col gap-3">
          <h2 className="h2 text-[17px]">{emailReady ? "Or use Google" : "You have a password and a Gmail address"}</h2>
          <p className="text-[13.5px] muted">{emailReady ? "If your email is a Gmail or Google address, prove it's you with Google instead." : "Prove it's you with Google, then choose a new password. Nothing is sent by email."}</p>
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
          <h2 className="h2 text-[17px]">{emailReady ? "Your email no longer works" : "You're a manager without a Google address"}</h2>
          <p className="text-[13.5px] muted">Contact RiadPass support. After checking it&apos;s really you, we&apos;ll give you a temporary password.</p>
          <Link href="/contact?topic=question" className="btn btn-sm self-start">Contact support</Link>
        </section>

        <Link href="/login" className="btn btn-block">Back to log in</Link>
      </div>
    </AuthShell>
  );
}
