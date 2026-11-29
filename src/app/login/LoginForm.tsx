"use client";

import { useActionState } from "react";
import Link from "next/link";
import { GoogleDivider } from "@/components/auth-shell";
import { GoogleMark } from "@/components/icons";
import { loginAction } from "./actions";

export function LoginForm({ googleEnabled, googleError }: { googleEnabled: boolean; googleError?: string }) {
  const [state, action, pending] = useActionState(loginAction, { error: "" });
  return (
    <form action={action} className="auth-card">
      <h1 className="h1 text-[30px]">Log in</h1>
      {googleEnabled && (
        <>
          <a href="/auth/google" className="btn btn-lg btn-block" data-testid="google-login">
            <GoogleMark />
            Continue with Google
          </a>
          <GoogleDivider label="or with email" />
        </>
      )}
      {googleError && (
        <div className="note n-bad" role="alert" data-testid="google-error">
          {googleError}
        </div>
      )}
      <label className="field">
        <span className="label">Email</span>
        <input className="input" type="email" name="email" autoComplete="email" required defaultValue={state.email} />
      </label>
      <label className="field">
        <span className="label">Password</span>
        <input className="input" type="password" name="password" autoComplete="current-password" required />
      </label>
      {state.error && (
        <div className="note n-bad" role="alert">
          {state.error}
        </div>
      )}
      <button className="btn btn-p btn-lg btn-block" disabled={pending}>
        {pending ? "Logging in…" : "Log in"}
      </button>
      <p className="text-center text-[13px] muted">Forgot your password? Receptionists: ask your manager to reset it. Managers: contact RiadPass support.</p>
      <p className="border-t border-[var(--line)] pt-4 text-center text-[14px]">
        New to RiadPass? <Link href="/signup" className="font-semibold" style={{ color: "var(--green)" }}>Create an account</Link>
      </p>
    </form>
  );
}
