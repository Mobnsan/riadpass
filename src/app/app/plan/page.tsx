import Link from "next/link";
import { Icon } from "@/components/icons";
import { PlanPrice } from "@/components/plans";
import { getBilling } from "@/lib/accounts";
import { getT } from "@/lib/staff-t";
import { requireManager } from "@/lib/auth";
import { formatDay } from "@/lib/dates";
import { PLANS, propertyLimitText, TRIAL_DAYS } from "@/lib/plans";
import { ChoosePlanForm } from "../manage-forms";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Plan") };
}

export default async function PlanPage() {
  const session = await requireManager();
  const { t, locale } = await getT();
  const long = (d: Date) => formatDay(d, locale, { day: "numeric", month: "long", year: "numeric" });
  const billing = await getBilling(session);
  const { plan, effective, status } = billing;
  const trialUsed = !!billing.trialEndsAt;
  const trialRunning = !!billing.trialEndsAt && billing.trialEndsAt.getTime() > Date.now();
  const trialUntil = billing.trialEndsAt ? long(billing.trialEndsAt) : "";

  const statusLine = {
    free: t("Free for good. Upgrade when you add more properties."),
    trial: t("Free trial until {date}.", { date: billing.trialEndsAt ? long(billing.trialEndsAt) : "" }),
    paid: t("Active and paid until {date}.", { date: billing.paidUntil ? long(billing.paidUntil) : "" }),
    trial_over: t("Your trial ended on {date}. You're on the Free plan until {plan} is activated.", { date: billing.trialEndsAt ? long(billing.trialEndsAt) : "", plan: t(plan.name) }),
  }[status];

  const note: Record<string, string | null> = {};
  for (const p of PLANS) {
    note[p.code] =
      p.code === plan.code ? t("Your plan") : p.monthlyPriceMad === 0 ? t("Free for good") : trialRunning ? t("Free trial until {date}", { date: trialUntil }) : trialUsed ? t("Activated after payment") : t("{n}-day free trial", { n: TRIAL_DAYS });
  }

  return (
    <>
      <header className="top">
        <div className="min-w-0 flex-1">
          <div className="text-[13px] muted">{session.orgName}</div>
          <h1 className="h1">{t("Plan")}</h1>
        </div>
      </header>
      <div className="content">
        <section className="card flex flex-col gap-4" data-testid="current-plan">
          <div className="flex flex-wrap items-start gap-4">
            <div className="min-w-0 flex-1">
              <div className="text-[13px] muted">{t("Current plan")}</div>
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-[26px] font-semibold tracking-[-0.03em]">{t(plan.name)}</span>
                <span className={`pill ${status === "trial_over" ? "s-to_review" : "s-confirmed"}`}>
                  {t({ free: "Free", trial: "Trial", paid: "Paid", trial_over: "Waiting for payment" }[status])}
                </span>
              </div>
              <p className="mt-1 text-[14px]">{statusLine}</p>
            </div>
            <PlanPrice plan={plan} t={t} />
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex justify-between text-[13px]">
              <span>{t("Properties")}</span>
              <span className="muted">{t("{n} of {limit}", { n: billing.propertyCount, limit: effective.maxProperties ?? t("unlimited") })}</span>
            </div>
            <div className="meter" aria-hidden="true">
              <span style={{ width: `${effective.maxProperties ? Math.min(100, (billing.propertyCount / effective.maxProperties) * 100) : 12}%` }} />
            </div>
            <p className="text-[12.5px] muted">{propertyLimitText(effective, t)} · {t("unlimited guest forms on every plan")}</p>
          </div>
          {plan.monthlyPriceMad > 0 && status !== "paid" && (
            <div className="note n-info" role="status">
              <Icon name="info" />
              <span>
                {status === "trial"
                  ? t("Card payment is coming soon. To keep {plan} after your trial, contact RiadPass and we'll activate it for you ({price} MAD per month, bank transfer accepted).", { plan: t(plan.name), price: plan.monthlyPriceMad })
                  : t("Card payment is coming soon. To keep {plan} now, contact RiadPass and we'll activate it for you ({price} MAD per month, bank transfer accepted).", { plan: t(plan.name), price: plan.monthlyPriceMad })}
              </span>
              <Link href="/contact?topic=billing" className="btn btn-sm">{t("Contact RiadPass")}</Link>
            </div>
          )}
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="h2">{t("Change plan")}</h2>
          <p className="text-[14px] muted">
            {t("Every plan includes unlimited guest forms.")}{" "}
            {trialRunning ? t("Your free trial covers every paid plan until {date}.", { date: trialUntil }) : trialUsed ? t("Your free trial has been used, so paid plans start once they're activated.") : t("Paid plans start with a {n}-day free trial.", { n: TRIAL_DAYS })}{" "}
            {t("If you move to a plan with fewer properties, online check-in pauses at the newest extra properties; nothing is deleted.")}
          </p>
          <ChoosePlanForm current={plan.code} note={note} />
        </section>
      </div>
    </>
  );
}
