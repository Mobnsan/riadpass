"use client";

import { useFormAction } from "@/components/use-form-action";
import { Icon } from "@/components/icons";
import { PLANS } from "@/lib/plans";
import { adminResetPasswordAction, type AdminState, updateOrganizationAction } from "./actions";

export function OrganizationForm({
  id,
  plan,
  trialEndsAt,
  paidUntil,
  suspended,
  reason,
}: {
  id: string;
  plan: string;
  trialEndsAt: string;
  paidUntil: string;
  suspended: boolean;
  reason: string;
}) {
  const [state, action, pending] = useFormAction(updateOrganizationAction, {} as AdminState);
  return (
    <form onSubmit={action} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="field">
          <span className="label">Plan</span>
          <select className="input" name="plan" defaultValue={plan}>
            {PLANS.map((p) => <option key={p.code} value={p.code}>{p.name} ({p.monthlyPriceMad} MAD)</option>)}
          </select>
        </label>
        <label className="field">
          <span className="label">Trial ends</span>
          <input className="input" type="date" name="trialEndsAt" defaultValue={trialEndsAt} />
        </label>
        <label className="field">
          <span className="label">Paid until</span>
          <input className="input" type="date" name="paidUntil" defaultValue={paidUntil} />
          <span className="hint">Set this when they pay.</span>
        </label>
      </div>
      <label className="flex items-center gap-2.5 text-[14px]">
        <input type="checkbox" name="suspended" defaultChecked={suspended} className="h-4 w-4 accent-[var(--danger)]" />
        Suspend this account (staff are locked out, guest check-in pauses, nothing is deleted)
      </label>
      <label className="field">
        <span className="label">Reason (kept in the platform log)</span>
        <input className="input" name="reason" defaultValue={reason} placeholder="e.g. Unpaid since March" />
      </label>
      {state.error && <div className="note n-bad" role="alert"><Icon name="alert" />{state.error}</div>}
      {state.ok && <div className="note n-info" role="status"><Icon name="check" />{state.ok}</div>}
      <button className="btn btn-p self-start" disabled={pending}>{pending ? "Saving…" : "Save account"}</button>
    </form>
  );
}

export function AdminResetPassword({ id, name }: { id: string; name: string }) {
  const [state, action, pending] = useFormAction(adminResetPasswordAction, {} as AdminState);
  return (
    <form
      className="flex flex-col items-end gap-2"
      onSubmit={(e) => {
        if (window.confirm(`Reset ${name}'s password? Only do this after checking who is asking.`)) action(e);
        else e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      {state.password ? (
        <span className="mono rounded-[10px] bg-[var(--ink)] px-3 py-1.5 text-[14px] text-white" data-testid="admin-temp-password">{state.password}</span>
      ) : (
        <button className="btn btn-sm" disabled={pending}>{pending ? "Resetting…" : "Reset password"}</button>
      )}
      {state.error && <span className="err-msg">{state.error}</span>}
    </form>
  );
}
