import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { CodeForm } from "@/components/code-form";
import { Icon } from "@/components/icons";
import { requireUser } from "@/lib/auth";
import { maskEmail } from "@/lib/email-codes";
import { mailReady } from "@/lib/mailer";
import { logoutAction } from "../login/actions";
import { resendVerifyAction, verifyCodeAction, verifyLaterAction } from "./actions";

export const metadata: Metadata = { title: "Confirm your email", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ sent?: string; wait?: string }> }) {
  const user = await requireUser();
  if (user.emailVerified || !user.hasPassword || user.role !== "manager" || !mailReady()) redirect(user.orgId ? "/app" : "/welcome");
  const sp = await searchParams;
  const failed = sp.sent === "failed";
  const wait = Number(sp.wait);
  return (
    <AuthShell mode="signup" eyebrow="One last check" title="Confirm your email." intro={`We send a 6-digit code to ${maskEmail(user.email)}. It works for 10 minutes.`}>
      <div className="auth-card">
        {sp.sent === "1" && (
          <div className="note n-info" role="status" data-testid="code-sent"><Icon name="mail" />Code sent. Check your inbox, and the spam folder too.</div>
        )}
        {failed && (
          <div className="note n-bad" role="alert" data-testid="code-failed"><Icon name="alert" />We couldn&apos;t send the email just now. Try again in a minute, or continue and confirm later.</div>
        )}
        {sp.sent === "limit" && <div className="note n-bad" role="alert"><Icon name="alert" />You asked for many codes. Wait an hour, or use the last code you received.</div>}
        {Number.isFinite(wait) && wait > 0 && (
          <div className="note n-warn" role="status"><Icon name="clock" />A code was just sent. You can ask for another one in {wait} seconds.</div>
        )}
        {!sp.sent && !sp.wait && (
          <div className="note n-info" role="status"><Icon name="info" />Press &ldquo;Send me a code&rdquo; and type the 6 digits from the email below.</div>
        )}
        <CodeForm action={verifyCodeAction} submit="Confirm my email" testId="verify-form" />
        <div className="flex flex-wrap items-center gap-2">
          <form action={resendVerifyAction} className="flex-1">
            <button className="btn btn-block" data-testid="code-resend"><Icon name="mail" className="ico-s" />{sp.sent || sp.wait ? "Send a new code" : "Send me a code"}</button>
          </form>
          <form action={logoutAction}><button className="btn btn-ghost">Log out</button></form>
        </div>
        {failed && (
          <form action={verifyLaterAction}>
            <button className="btn btn-ghost btn-block" data-testid="verify-later">Continue and confirm later</button>
          </form>
        )}
        <p className="text-[13px] muted">Wrong address? Log out and create the account again with the right email, or sign up with Google.</p>
      </div>
    </AuthShell>
  );
}
