"use client";

import { Field } from "@/components/field";
import { useFormAction } from "@/components/use-form-action";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth-rules";
import { resetPasswordAction, type ResetState } from "./actions";

export function ResetForm() {
  const [state, onSubmit, pending] = useFormAction(resetPasswordAction, {} as ResetState);
  const err = (f: string) => state.fields?.[f];
  return (
    <form onSubmit={onSubmit} className="auth-card" noValidate>
      <Field name="password" label="New password" type="password" icon="lock" reveal autoComplete="new-password" error={err("password")} hint={`At least ${MIN_PASSWORD_LENGTH} characters`} />
      <Field name="confirm" label="New password again" type="password" icon="lock" reveal autoComplete="new-password" error={err("confirm")} />
      <button className="btn btn-p btn-lg btn-block" disabled={pending}>{pending ? <><span className="btn-spin" aria-hidden="true" />Saving…</> : "Save and log in"}</button>
    </form>
  );
}
