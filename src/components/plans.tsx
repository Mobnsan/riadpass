import { Icon } from "@/components/icons";
import { type Plan, PLANS, TRIAL_DAYS } from "@/lib/plans";

export function PlanPrice({ plan }: { plan: Plan }) {
  return plan.monthlyPriceMad === 0 ? (
    <span className="text-[26px] font-semibold tracking-[-0.03em]">Free</span>
  ) : (
    <span>
      <span className="text-[26px] font-semibold tracking-[-0.03em]">{plan.monthlyPriceMad} MAD</span>
      <span className="text-[13px] muted"> / month</span>
    </span>
  );
}

export function PlanPicker({ name = "plan", value, note }: { name?: string; value: string; note?: (plan: Plan) => string | null }) {
  return (
    <div className="plan-grid" role="radiogroup">
      {PLANS.map((plan) => (
        <label key={plan.code} className="plan-card" data-plan={plan.code}>
          <input type="radio" name={name} value={plan.code} defaultChecked={plan.code === value} className="sr-only" />
          <span className="flex items-center justify-between gap-2">
            <span className="text-[15px] font-semibold">{plan.name}</span>
            {plan.code === "pro" && <span className="pill s-to_review">Popular</span>}
            <span className="plan-check" aria-hidden="true"><Icon name="check" className="ico-s" /></span>
          </span>
          <PlanPrice plan={plan} />
          <span className="text-[13px] muted">{plan.tagline}</span>
          <ul className="flex flex-col gap-1.5 text-[13px]">
            {plan.features.map((f) => (
              <li key={f} className="flex items-start gap-2"><Icon name="check" className="ico-s mt-[2px] flex-none text-[var(--green)]" />{f}</li>
            ))}
          </ul>
          <span className="text-[12px] font-medium" style={{ color: "var(--green)" }}>
            {note?.(plan) ?? (plan.monthlyPriceMad > 0 ? `${TRIAL_DAYS}-day free trial` : "Free for good")}
          </span>
        </label>
      ))}
    </div>
  );
}
