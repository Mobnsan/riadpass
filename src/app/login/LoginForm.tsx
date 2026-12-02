"use client";

import { useActionState, useRef } from "react";
import { GoogleDivider } from "@/components/auth-shell";
import { Field } from "@/components/field";
import { GoogleMark } from "@/components/icons";
import { loginAction } from "./actions";

export function LoginForm({ googleEnabled, googleError }: { googleEnabled: boolean; googleError?: string }) {
  const [state, action, pending] = useActionState(loginAction, { error: "" });
  const remember = useRef<HTMLInputElement>(null);
  return (
    <form action={action} className="auth-card">
      {googleEnabled && (
        <>
          <a
            href="/auth/google"
            className="btn btn-lg btn-block"
            data-testid="google-login"
            onClick={(e) => {
              e.currentTarget.href = remember.current?.checked === false ? "/auth/google?remember=0" : "/auth/google";
            }}
          >
            <GoogleMark />
            Continue with Google
          </a>
          <GoogleDivider label="or with your email" />
        </>
      )}
      {googleError && (
        <div className="note n-bad" role="alert" data-testid="google-error">
          {googleError}
        </div>
      )}
      <Field name="email" label="Email" type="email" icon="mail" autoComplete="email" required defaultValue={state.email} placeholder="you@yourriad.com" />
      <Field name="password" label="Password" type="password" icon="lock" reveal autoComplete="current-password" required placeholder="Your password" />
      <label className="flex items-start gap-2.5 text-[13.5px]">
        <input ref={remember} key={String(state.remember ?? true)} type="checkbox" name="remember" defaultChecked={state.remember ?? true} className="mt-[3px] h-4 w-4 flex-none accent-[var(--green)]" />
        <span>
          Keep me signed in on this device
          <span className="block text-[12.5px] muted">Untick on a shared reception computer.</span>
        </span>
      </label>
      {state.error && (
        <div className="note n-bad" role="alert">
          {state.error}
        </div>
      )}
      <button className="btn btn-p btn-lg btn-block" disabled={pending}>
        {pending ? "Logging in…" : "Log in"}
      </button>
      <a href="/forgot" className="text-center text-[14px] font-medium" style={{ color: "var(--green)" }} data-testid="forgot-link">Forgot your password?</a>
    </form>
  );
}
