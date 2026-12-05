import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { CodeForm } from "@/components/code-form";
import { Icon } from "@/components/icons";
import { maskEmail } from "@/lib/email-codes";
import { CODE_COOKIE, readCodePass } from "@/lib/reset-code";
import { checkResetCodeAction, resendResetCodeAction } from "../actions";

export const metadata: Metadata = { title: "Enter your code", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function ResetCodePage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const pass = await readCodePass((await cookies()).get(CODE_COOKIE)?.value);
  if (!pass) redirect("/forgot?code=expired");
  const { sent } = await searchParams;
  return (
    <AuthShell mode="login" eyebrow="Forgot your password" title="Check your email." intro={`If an account uses ${maskEmail(pass.email)}, we've sent it a 6-digit code. It works for 10 minutes.`}>
      <div className="auth-card">
        {sent === "1" && <div className="note n-info" role="status"><Icon name="mail" />New code sent. Only the latest code works.</div>}
        {sent === "limit" && <div className="note n-bad" role="alert"><Icon name="alert" />Too many codes asked for. Wait an hour and try again.</div>}
        {sent === "failed" && <div className="note n-bad" role="alert"><Icon name="alert" />We couldn&apos;t send the email just now. Try again in a minute.</div>}
        <CodeForm action={checkResetCodeAction} submit="Continue" testId="reset-code-form" />
        <p className="text-[13px] muted">Nothing after a few minutes? Check the spam folder, then ask for a new code.</p>
        <div className="flex flex-wrap gap-2">
          <form action={resendResetCodeAction} className="flex-1"><button className="btn btn-block" data-testid="reset-code-resend"><Icon name="mail" className="ico-s" />Send a new code</button></form>
          <Link href="/forgot" className="btn btn-ghost">Use another email</Link>
        </div>
      </div>
    </AuthShell>
  );
}
