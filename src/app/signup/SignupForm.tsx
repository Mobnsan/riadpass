"use client";

import Link from "next/link";
import { useFormAction } from "@/components/use-form-action";
import { GoogleDivider } from "@/components/auth-shell";
import { EmailSuggestion, Field } from "@/components/field";
import { SocialButtons } from "@/components/social-buttons";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth-rules";
import { signupAction } from "./actions";

export function SignupForm({ googleEnabled, facebookEnabled, passwordEnabled, notice }: { googleEnabled: boolean; facebookEnabled: boolean; passwordEnabled: boolean; notice?: { tone: "n-info" | "n-bad"; text: string } }) {
  const [state, action, pending] = useFormAction(signupAction, {});
  const err = (f: string) => state.fields?.[f];
  return (
    <form onSubmit={action} className="auth-card" noValidate>
      <ol className="au-steps" aria-label="Three steps">
        <li aria-current="step"><span>1</span>Your account</li>
        <li><span>2</span>Your property</li>
        <li><span>3</span>Your plan</li>
      </ol>
      {notice && <div className={`note ${notice.tone}`} role="alert" data-testid="signup-notice">{notice.text}</div>}
      <SocialButtons google={googleEnabled} facebook={facebookEnabled} mode="signup" />
      {!googleEnabled && !facebookEnabled && !passwordEnabled && <div className="note n-warn" role="status">Sign-up isn&apos;t open on this site yet.</div>}
      {!passwordEnabled && <p className="text-[13px] muted">Receptionists don&apos;t sign up: your manager creates your account in RiadPass and gives you your login.</p>}
      {(googleEnabled || facebookEnabled) && passwordEnabled && <GoogleDivider label="or with your email" />}
      {passwordEnabled && (
        <>
      <Field name="name" label="Your name" icon="user" placeholder="Amina El Fassi" autoComplete="name" defaultValue={state.values?.name} error={err("name")} />
      <Field name="email" label="Email" type="email" icon="mail" placeholder="you@yourriad.com" autoComplete="email" defaultValue={state.values?.email} error={err("email")} />
      <EmailSuggestion suggestion={state.suggestion} warned={state.warned} />
      <Field name="password" label="Password" type="password" icon="lock" reveal autoComplete="new-password" error={err("password")} hint={`At least ${MIN_PASSWORD_LENGTH} characters`} />
      <Field name="confirm" label="Password again" type="password" icon="lock" reveal autoComplete="new-password" error={err("confirm")} />
      <label className="flex items-start gap-2.5 text-[13.5px]">
        <input type="checkbox" name="terms" className="mt-1 h-4 w-4 flex-none accent-[var(--green)]" />
        <span>
          I&apos;m 18 or older and I accept the <Link href="/terms" target="_blank">terms of service</Link> and the <Link href="/privacy" target="_blank">privacy policy</Link>.
        </span>
      </label>
      {err("terms") && <span className="err-msg -mt-2">{err("terms")}</span>}
      {state.error && <div className="note n-bad" role="alert">{state.error}</div>}
      <button className="btn btn-p btn-lg btn-block" disabled={pending}>{pending ? "Creating your account…" : "Create account"}</button>
        </>
      )}
    </form>
  );
}
