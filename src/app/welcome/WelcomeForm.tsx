"use client";

import { useFormAction } from "@/components/use-form-action";
import { Field } from "@/components/field";
import { PlanPicker } from "@/components/plans";
import { welcomeAction } from "./actions";

export function WelcomeForm({ firstName }: { firstName: string }) {
  const [state, action, pending] = useFormAction(welcomeAction, {});
  const err = (f: string) => state.fields?.[f];
  return (
    <form onSubmit={action} className="flex flex-col gap-6" noValidate>
      <div className="flex flex-col gap-1">
        <h1 className="h1 text-[30px]">Welcome{firstName ? `, ${firstName}` : ""}</h1>
        <p className="text-[15px] muted">Three quick things and your guests can start checking in.</p>
      </div>

      <section className="card flex flex-col gap-4">
        <h2 className="h2"><span className="step-num">1</span>Your business</h2>
        <Field name="organizationName" label="Business name" placeholder="e.g. Atlas Stays" error={err("organizationName")} hint="Shown to your team. Guests see the property name." autoComplete="organization" />
      </section>

      <section className="card flex flex-col gap-4">
        <h2 className="h2"><span className="step-num">2</span>Your first property</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="name" label="Property name" placeholder="e.g. Riad Dar Zitoun" error={err("name")} />
          <Field name="city" label="City" placeholder="e.g. Marrakech" error={err("city")} autoComplete="address-level2" />
          <Field name="address" label="Address" placeholder="Optional" error={err("address")} autoComplete="street-address" />
          <Field name="phone" label="Reception phone" placeholder="Optional" error={err("phone")} type="tel" autoComplete="tel" />
        </div>
        <p className="hint">You can add more properties later, depending on your plan.</p>
      </section>

      <section className="card flex flex-col gap-4">
        <h2 className="h2"><span className="step-num">3</span>Choose a plan</h2>
        <p className="text-[14px] muted">Every plan has unlimited guest forms. Paid plans start with a free trial, no card needed. You can change plan at any time.</p>
        <PlanPicker value="free" />
        {err("plan") && <span className="err-msg">{err("plan")}</span>}
      </section>

      {state.error && <div className="note n-bad" role="alert">{state.error}</div>}
      <button className="btn btn-p btn-lg self-start" disabled={pending}>{pending ? "Setting things up…" : "Start using RiadPass"}</button>
    </form>
  );
}
