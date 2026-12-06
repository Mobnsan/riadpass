"use client";

import { useFormAction } from "@/components/use-form-action";

export type CodeState = { error?: string };

export function CodeForm({ action, submit, testId }: { action: (prev: CodeState, form: FormData) => Promise<CodeState>; submit: string; testId: string }) {
  const [state, onSubmit, pending] = useFormAction(action, {} as CodeState);
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3" noValidate data-testid={testId}>
      <div className="field">
        <label className="label" htmlFor="email-code">6-digit code</label>
        <input
          id="email-code"
          name="code"
          className={`input code-input ${state.error ? "err" : ""}`}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={7}
          onInput={(e) => {
            const el = e.currentTarget;
            const digits = el.value.replace(/[^0-9]/g, "").slice(0, 6);
            if (digits !== el.value) el.value = digits;
          }}
          placeholder="000000"
          dir="ltr"
          aria-invalid={!!state.error}
          aria-describedby={state.error ? "email-code-note" : undefined}
          autoFocus
          required
        />
        {state.error && <span id="email-code-note" className="err-msg" role="alert">{state.error}</span>}
      </div>
      <button className="btn btn-p btn-lg btn-block" disabled={pending}>{pending ? <><span className="btn-spin" aria-hidden="true" />Checking…</> : submit}</button>
    </form>
  );
}
