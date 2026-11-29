import { describe, expect, it } from "vitest";
import { billingStatus, PLANS, planByCode, propertyLimitLabel } from "./plans";

const now = new Date("2026-12-01T12:00:00Z");
const before = new Date("2026-11-20T12:00:00Z");
const after = new Date("2026-12-10T12:00:00Z");

describe("plans", () => {
  it("are ordered by price and limit", () => {
    const prices = PLANS.map((p) => p.monthlyPriceMad);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    expect(PLANS.at(-1)?.maxProperties).toBeNull();
  });

  it("falls back to Free for unknown codes", () => {
    expect(planByCode("gold").code).toBe("free");
  });

  it("labels property limits", () => {
    expect(propertyLimitLabel(planByCode("free"))).toBe("1 property");
    expect(propertyLimitLabel(planByCode("basic"))).toBe("Up to 3 properties");
    expect(propertyLimitLabel(planByCode("scale"))).toBe("Unlimited properties");
  });
});

describe("billing status", () => {
  it("gives the full plan during the trial", () => {
    const b = billingStatus("pro", after, null, now);
    expect(b.status).toBe("trial");
    expect(b.effective.code).toBe("pro");
  });

  it("drops to Free when the trial ends unpaid", () => {
    const b = billingStatus("pro", before, null, now);
    expect(b.status).toBe("trial_over");
    expect(b.effective.code).toBe("free");
    expect(b.plan.code).toBe("pro");
  });

  it("keeps the plan while it is paid", () => {
    const b = billingStatus("basic", before, after, now);
    expect(b.status).toBe("paid");
    expect(b.effective.code).toBe("basic");
  });

  it("drops to Free when payment lapses", () => {
    expect(billingStatus("basic", null, before, now).effective.code).toBe("free");
  });

  it("treats the Free plan as free", () => {
    expect(billingStatus("free", null, null, now).status).toBe("free");
  });
});
