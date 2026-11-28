"use client";

import { useActionState } from "react";
import { loginAction } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, { error: "" });
  return (
    <form action={action} className="auth-card">
      <h1 className="h1 text-[30px]">Log in</h1>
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
      <p className="text-center text-[13px] muted">Forgot your password? Ask your riad manager to reset it.</p>
    </form>
  );
}
