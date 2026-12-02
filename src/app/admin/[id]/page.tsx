import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { getOrganizationDetail } from "@/lib/admin";
import { formatDay, toIsoDate } from "@/lib/dates";
import { planByCode } from "@/lib/plans";
import { AdminResetPassword, OrganizationForm } from "../forms";

export const metadata = { title: "Account" };

const STATE: Record<string, string> = { active: "s-confirmed", locked: "s-to_review", suspended: "s-rejected", missing: "s-mute" };

export default async function AdminOrganizationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const detail = await getOrganizationDetail(id);
  if (!detail) notFound();
  const { org, people, properties } = detail;
  const short = (d: Date) => formatDay(d);

  return (
    <>
      <div className="flex items-center gap-3">
        <Link href="/admin" className="round" aria-label="Back to accounts"><Icon name="back" /></Link>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] muted">Since {short(org.createdAt)} · effective plan {planByCode(org.effectivePlan).name}</div>
          <h1 className="h1 truncate">{org.name}</h1>
        </div>
      </div>
      <div className="split">
        <div className="wide">
          <section className="card flex flex-col gap-4">
            <h2 className="h2">Plan and access</h2>
            <OrganizationForm
              id={org.id}
              plan={org.plan}
              trialEndsAt={org.trialEndsAt ? toIsoDate(org.trialEndsAt) : ""}
              paidUntil={org.paidUntil ? toIsoDate(org.paidUntil) : ""}
              suspended={!!org.suspendedAt}
              reason=""
            />
          </section>
          <section className="card flex flex-col gap-3">
            <h2 className="h2">People</h2>
            {people.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-3 border-t border-[var(--line)] pt-3 first-of-type:border-0 first-of-type:pt-0">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.name} <span className="text-[12.5px] capitalize muted">· {p.role}</span></span>
                  <span className="block truncate text-[12.5px] muted">
                    {p.email} · {[p.hasPassword && "password", p.google && "Google"].filter(Boolean).join(" + ") || "no login"}
                    {p.emailVerified ? " · verified email" : ""}
                  </span>
                </span>
                {p.hasPassword || !p.google ? <AdminResetPassword id={p.id} name={p.name} /> : <span className="text-[12.5px] muted">Google only</span>}
              </div>
            ))}
          </section>
        </div>
        <div className="narrow">
          <section className="card flex flex-col gap-3">
            <h2 className="h2">Properties</h2>
            {properties.map((p) => (
              <div key={p.id} className="flex items-center gap-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.name}</span>
                  <span className="block text-[12.5px] muted">{p.city} · added {short(p.createdAt)}</span>
                </span>
                <span className={`pill ${STATE[p.state] ?? "s-mute"}`}>{p.state}</span>
              </div>
            ))}
          </section>
          <section className="card flex flex-col gap-2 text-[13px]">
            <h2 className="h2">Activity</h2>
            <span>{org.forms30d} {org.forms30d === 1 ? "guest form" : "guest forms"} in the last 30 days</span>
            <span>{org.staff} {org.staff === 1 ? "person" : "people"} · {org.properties} {org.properties === 1 ? "property" : "properties"}</span>
          </section>
        </div>
      </div>
    </>
  );
}
