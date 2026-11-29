import { Icon } from "@/components/icons";
import { PlanPrice } from "@/components/plans";
import { getBilling } from "@/lib/accounts";
import { requireManager } from "@/lib/auth";
import { formatDay } from "@/lib/dates";
import { PLANS, propertyLimitLabel, TRIAL_DAYS } from "@/lib/plans";
import { ChoosePlanForm } from "../manage-forms";

export const metadata = { title: "Plan" };

const long = (d: Date) => formatDay(d, "en-GB", { day: "numeric", month: "long", year: "numeric" });

export default async function PlanPage() {
  const session = await requireManager();
  const billing = await getBilling(session);
  const { plan, effective, status } = billing;
  const trialUsed = !!billing.trialEndsAt;

  const statusLine = {
    free: "Free for good. Upgrade when you add more properties.",
    trial: `Free trial until ${billing.trialEndsAt ? long(billing.trialEndsAt) : ""}.`,
    paid: `Active and paid until ${billing.paidUntil ? long(billing.paidUntil) : ""}.`,
    trial_over: `Your trial ended on ${billing.trialEndsAt ? long(billing.trialEndsAt) : ""}. You're on the Free plan until ${plan.name} is activated.`,
  }[status];

  const note: Record<string, string | null> = {};
  for (const p of PLANS) {
    note[p.code] =
      p.code === plan.code ? "Your plan" : p.monthlyPriceMad === 0 ? "Free for good" : trialUsed ? "Activated after payment" : `${TRIAL_DAYS}-day free trial`;
  }

  return (
    <>
      <header className="top">
        <div className="min-w-0 flex-1">
          <div className="text-[13px] muted">{session.orgName}</div>
          <h1 className="h1">Plan</h1>
        </div>
      </header>
      <div className="content">
        <section className="card flex flex-col gap-4" data-testid="current-plan">
          <div className="flex flex-wrap items-start gap-4">
            <div className="min-w-0 flex-1">
              <div className="text-[13px] muted">Current plan</div>
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-[26px] font-semibold tracking-[-0.03em]">{plan.name}</span>
                <span className={`pill ${status === "trial_over" ? "s-to_review" : "s-confirmed"}`}>
                  {{ free: "Free", trial: "Trial", paid: "Paid", trial_over: "Waiting for payment" }[status]}
                </span>
              </div>
              <p className="mt-1 text-[14px]">{statusLine}</p>
            </div>
            <PlanPrice plan={plan} />
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex justify-between text-[13px]">
              <span>Properties</span>
              <span className="muted">{billing.propertyCount} of {effective.maxProperties ?? "unlimited"}</span>
            </div>
            <div className="meter" aria-hidden="true">
              <span style={{ width: `${effective.maxProperties ? Math.min(100, (billing.propertyCount / effective.maxProperties) * 100) : 12}%` }} />
            </div>
            <p className="text-[12.5px] muted">{propertyLimitLabel(effective)} · unlimited guest forms on every plan</p>
          </div>
          {plan.monthlyPriceMad > 0 && status !== "paid" && (
            <div className="note n-info" role="status">
              <Icon name="info" />
              <span>
                Card payment is coming soon. To keep {plan.name} {status === "trial" ? "after your trial" : "now"}, contact RiadPass and we&apos;ll activate it
                for you ({plan.monthlyPriceMad} MAD per month, bank transfer accepted).
              </span>
            </div>
          )}
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="h2">Change plan</h2>
          <p className="text-[14px] muted">
            Every plan includes unlimited guest forms. {trialUsed ? "Your free trial has been used, so paid plans start once they're activated." : `Paid plans start with a ${TRIAL_DAYS}-day free trial.`} If you move to a plan with fewer properties, online check-in pauses at the newest extra properties; nothing is deleted.
          </p>
          <ChoosePlanForm current={plan.code} note={note} />
        </section>
      </div>
    </>
  );
}
