export const PLAN_CODES = ["free", "basic", "pro", "scale"] as const;
export type PlanCode = (typeof PLAN_CODES)[number];

export type Plan = {
  code: PlanCode;
  name: string;
  maxProperties: number | null;
  monthlyPriceMad: number;
  tagline: string;
  features: string[];
};

export const TRIAL_DAYS = 14;

export const PLANS: Plan[] = [
  {
    code: "free",
    name: "Free",
    maxProperties: 1,
    monthlyPriceMad: 0,
    tagline: "One property, for good",
    features: ["1 property", "Unlimited guest forms", "Guest form in 4 languages", "Reception QR and personal links"],
  },
  {
    code: "basic",
    name: "Basic",
    maxProperties: 3,
    monthlyPriceMad: 149,
    tagline: "For a small group of riads",
    features: ["Up to 3 properties", "Unlimited guest forms", "Receptionists per property", "Everything in Free"],
  },
  {
    code: "pro",
    name: "Pro",
    maxProperties: 15,
    monthlyPriceMad: 299,
    tagline: "For busy property managers",
    features: ["Up to 15 properties", "Unlimited guest forms", "Priority support", "Everything in Basic"],
  },
  {
    code: "scale",
    name: "Scale",
    maxProperties: null,
    monthlyPriceMad: 499,
    tagline: "For large groups and chains",
    features: ["Unlimited properties", "Unlimited guest forms", "Help setting up", "Everything in Pro"],
  },
];

export function planByCode(code: string): Plan {
  return PLANS.find((p) => p.code === code) ?? PLANS[0];
}

export function isPlanCode(value: unknown): value is PlanCode {
  return typeof value === "string" && (PLAN_CODES as readonly string[]).includes(value);
}

export function propertyLimitLabel(plan: Plan): string {
  return plan.maxProperties === null ? "Unlimited properties" : plan.maxProperties === 1 ? "1 property" : `Up to ${plan.maxProperties} properties`;
}

export function propertyLimitText(plan: Plan, t: (key: string, vars?: Record<string, string | number>) => string): string {
  return plan.maxProperties === null ? t("Unlimited properties") : plan.maxProperties === 1 ? t("1 property") : t("Up to {n} properties", { n: plan.maxProperties });
}

export type Billing = {
  plan: Plan;
  effective: Plan;
  trialEndsAt: Date | null;
  paidUntil: Date | null;
  status: "paid" | "trial" | "free" | "trial_over";
};

export function billingStatus(planCode: string, trialEndsAt: Date | null, paidUntil: Date | null, now = new Date()): Billing {
  const plan = planByCode(planCode);
  const paid = !!paidUntil && paidUntil > now;
  const inTrial = !!trialEndsAt && trialEndsAt > now;
  const effective = paid || inTrial ? plan : planByCode("free");
  const status = plan.code === "free" ? "free" : paid ? "paid" : inTrial ? "trial" : "trial_over";
  return { plan, effective, trialEndsAt, paidUntil, status };
}
