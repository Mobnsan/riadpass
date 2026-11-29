"use client";

import { useActionState } from "react";
import { GoogleDivider } from "@/components/auth-shell";
import { Field } from "@/components/field";
import { GoogleMark } from "@/components/icons";
import { loginAction } from "./actions";

export function LoginForm({ googleEnabled, googleError }: { googleEnabled: boolean; googleError?: string }) {
  const [state, action, pending] = useActionState(loginAction, { error: "" });
  return (
    <form action={action} className="auth-card">
      {googleEnabled && (
        <>
          <a href="/auth/google" className="btn btn-lg btn-block" data-testid="google-login">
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
      {state.error && (
        <div className="note n-bad" role="alert">
          {state.error}
        </div>
      )}
      <button className="btn btn-p btn-lg btn-block" disabled={pending}>
        {pending ? "Logging in…" : "Log in"}
      </button>
      <p className="text-center text-[12.5px] leading-relaxed muted">
        Forgot your password? Receptionists: ask your manager to reset it. Managers: contact RiadPass support.
      </p>
    </form>
  );
}
