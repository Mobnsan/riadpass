"use client";

import Link from "next/link";
import { useFormAction } from "@/components/use-form-action";
import { GoogleDivider } from "@/components/auth-shell";
import { Field } from "@/components/field";
import { GoogleMark } from "@/components/icons";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth-rules";
import { signupAction } from "./actions";

export function SignupForm({ googleEnabled, notice }: { googleEnabled: boolean; notice?: { tone: "n-info" | "n-bad"; text: string } }) {
  const [state, action, pending] = useFormAction(signupAction, {});
  const err = (f: string) => state.fields?.[f];
  return (
    <form onSubmit={action} className="auth-card" noValidate>
      <div className="flex flex-col gap-1">
        <h1 className="h1 text-[30px]">Create your account</h1>
        <p className="text-[14px] muted">For hotels, riads, guest houses and furnished rentals. Start free, no card needed.</p>
      </div>
      {notice && <div className={`note ${notice.tone}`} role="alert" data-testid="signup-notice">{notice.text}</div>}
      {googleEnabled && (
        <>
          <a href="/auth/google?mode=signup" className="btn btn-lg btn-block" data-testid="google-signup">
            <GoogleMark />
            Sign up with Google
          </a>
          <GoogleDivider label="or with email" />
        </>
      )}
      <Field name="name" label="Your name" autoComplete="name" defaultValue={state.values?.name} error={err("name")} />
      <Field name="email" label="Email" type="email" autoComplete="email" defaultValue={state.values?.email} error={err("email")} />
      <Field name="password" label="Password" type="password" autoComplete="new-password" error={err("password")} hint={`At least ${MIN_PASSWORD_LENGTH} characters`} />
      <Field name="confirm" label="Password again" type="password" autoComplete="new-password" error={err("confirm")} />
      <label className="flex items-start gap-2.5 text-[13.5px]">
        <input type="checkbox" name="terms" className="mt-1 h-4 w-4 flex-none accent-[var(--green)]" />
        <span>
          I accept the <Link href="/terms" target="_blank">terms of service</Link> and the <Link href="/privacy" target="_blank">privacy policy</Link>.
        </span>
      </label>
      {err("terms") && <span className="err-msg -mt-2">{err("terms")}</span>}
      {state.error && <div className="note n-bad" role="alert">{state.error}</div>}
      <button className="btn btn-p btn-lg btn-block" disabled={pending}>{pending ? "Creating your account…" : "Create account"}</button>
      <p className="border-t border-[var(--line)] pt-4 text-center text-[14px]">
        Already have an account? <Link href="/login" className="font-semibold" style={{ color: "var(--green)" }}>Log in</Link>
      </p>
    </form>
  );
}
