import Link from "next/link";
import { Icon } from "@/components/icons";
import { getBilling, listProperties } from "@/lib/accounts";
import { requireStaff } from "@/lib/auth";
import { propertyLimitLabel } from "@/lib/plans";
import { AddPropertyForm } from "../manage-forms";
import { switchPropertyAction } from "../manage-actions";

export const metadata = { title: "Properties" };

const STATE: Record<string, { label: string; cls: string }> = {
  active: { label: "Check-in open", cls: "s-confirmed" },
  locked: { label: "Paused by plan", cls: "s-to_review" },
  suspended: { label: "Suspended", cls: "s-rejected" },
  missing: { label: "Unavailable", cls: "s-mute" },
};

export default async function PropertiesPage() {
  const session = await requireStaff();
  const manager = session.role === "manager";
  const [properties, billing] = await Promise.all([listProperties(session), manager ? getBilling(session) : Promise.resolve(null)]);
  const limit = billing?.effective.maxProperties ?? null;
  const atLimit = billing ? limit !== null && billing.propertyCount >= limit : true;

  return (
    <>
      <header className="top">
        <div className="min-w-0 flex-1">
          <div className="text-[13px] muted">{manager ? session.orgName : "Where you work"}</div>
          <h1 className="h1">Properties</h1>
        </div>
        {billing && (
          <span className="pill s-mute" data-testid="property-usage">
            {billing.propertyCount} of {limit === null ? "unlimited" : limit} · {billing.effective.name}
          </span>
        )}
      </header>
      <div className="content">
        <div className="prop-grid">
          {properties.map((p) => (
            <article key={p.id} className={`prop-card ${p.current ? "is-current" : ""}`} data-testid="property-card">
              <img src={p.coverImage || "/photos/courtyard-pool.jpg"} alt="" />
              <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-[16px] font-semibold">{p.name}</h2>
                    <div className="truncate text-[13px] muted">{[p.address, p.city].filter(Boolean).join(", ")}</div>
                  </div>
                  <span className={`pill ${STATE[p.state].cls}`}>{STATE[p.state].label}</span>
                </div>
                <div className="flex gap-4 text-[13px] muted">
                  <span><strong className="text-[var(--ink)]">{p.toReview}</strong> to review</span>
                  <span><strong className="text-[var(--ink)]">{p.staff}</strong> receptionist{p.staff === 1 ? "" : "s"}</span>
                </div>
                <div className="mt-auto flex flex-wrap gap-2">
                  {p.current ? (
                    <span className="btn btn-sm" aria-disabled="true" style={{ background: "var(--green-soft)", borderColor: "transparent", color: "var(--green)" }}><Icon name="check" className="ico-s" />Current</span>
                  ) : (
                    <form action={switchPropertyAction}>
                      <input type="hidden" name="id" value={p.id} />
                      <button className="btn btn-sm btn-p"><Icon name="swap" className="ico-s" />Switch here</button>
                    </form>
                  )}
                  {manager && (
                    <Link href={`/app/properties/${p.id}`} className="btn btn-sm"><Icon name="settings" className="ico-s" />Settings</Link>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>

        {manager && billing && (
          <section className="card flex flex-col gap-4" id="add">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="h2 flex-1">Add a property</h2>
              <span className="text-[13px] muted">{propertyLimitLabel(billing.effective)} on {billing.effective.name}</span>
            </div>
            {atLimit && (
              <div className="note n-warn" role="status">
                <Icon name="info" />
                <span>
                  You&apos;ve used all the properties on the {billing.effective.name} plan. <Link href="/app/plan">Choose a bigger plan</Link> to add more.
                </span>
              </div>
            )}
            <AddPropertyForm disabled={atLimit} />
          </section>
        )}
      </div>
    </>
  );
}
