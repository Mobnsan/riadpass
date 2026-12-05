"use client";

import { Field } from "@/components/field";
import { useFormAction } from "@/components/use-form-action";
import { requestResetCodeAction, type ForgotState } from "./actions";

export function EmailCodeForm() {
  const [state, onSubmit, pending] = useFormAction(requestResetCodeAction, {} as ForgotState);
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3" noValidate data-testid="reset-code-request">
      <Field name="email" label="Your email" type="email" icon="mail" autoComplete="email" placeholder="you@yourriad.com" defaultValue={state.email} error={state.error} />
      <button className="btn btn-p btn-lg btn-block" disabled={pending}>{pending ? <><span className="btn-spin" aria-hidden="true" />Sending…</> : "Email me a code"}</button>
    </form>
  );
}
