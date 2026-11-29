import Link from "next/link";
import { Icon } from "@/components/icons";
import { type AdminOrganization, listOrganizations } from "@/lib/admin";
import { formatDay } from "@/lib/dates";
import { planByCode } from "@/lib/plans";

export const metadata = { title: "Accounts" };

function statusOf(o: AdminOrganization): { label: string; cls: string } {
  const now = Date.now();
  if (o.suspendedAt) return { label: "Suspended", cls: "s-rejected" };
  if (o.plan === "free") return { label: "Free", cls: "s-mute" };
  if (o.paidUntil && o.paidUntil.getTime() > now) return { label: "Paid", cls: "s-confirmed" };
  if (o.trialEndsAt && o.trialEndsAt.getTime() > now) return { label: "Trial", cls: "s-opened" };
  return { label: "Awaiting payment", cls: "s-to_review" };
}

const short = (d: Date) => formatDay(d);

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const [{ q = "", status = "" }, all] = await Promise.all([searchParams, listOrganizations()]);
  const needle = q.trim().toLowerCase();
  const rows = all.filter(
    (o) => (!needle || o.name.toLowerCase().includes(needle) || (o.ownerEmail ?? "").includes(needle)) && (!status || statusOf(o).label === status),
  );
  const count = (label: string) => all.filter((o) => statusOf(o).label === label).length;
  const mrr = all
    .filter((o) => statusOf(o).label === "Paid")
    .reduce((sum, o) => sum + planByCode(o.plan).monthlyPriceMad, 0);

  return (
    <>
      <div>
        <h1 className="h1">Accounts</h1>
        <p className="text-[14px] muted">Every business using RiadPass. Activate paid plans here after payment.</p>
      </div>
      <div className="kpis">
        {[
          ["Accounts", all.length],
          ["Paid", count("Paid")],
          ["On trial", count("Trial")],
          ["Awaiting payment", count("Awaiting payment")],
          ["Monthly revenue", `${mrr} MAD`],
        ].map(([label, value]) => (
          <div key={label} className="kpi"><div className="text-[13px] muted">{label}</div><div className="text-[26px] font-semibold tracking-[-0.03em]">{value}</div></div>
        ))}
      </div>
      <form className="flex flex-wrap gap-2">
        <input className="input search flex-1" name="q" defaultValue={q} placeholder="Search by business or owner email" aria-label="Search accounts" />
        <select className="input w-auto" name="status" defaultValue={status} aria-label="Status">
          <option value="">All statuses</option>
          {["Paid", "Trial", "Awaiting payment", "Free", "Suspended"].map((s) => <option key={s}>{s}</option>)}
        </select>
        <button className="btn">Filter</button>
      </form>
      <section className="card flex flex-col gap-1 p-2">
        {rows.length === 0 && <p className="p-4 text-[14px] muted">No account matches.</p>}
        {rows.map((o) => {
          const s = statusOf(o);
          return (
            <Link key={o.id} href={`/admin/${o.id}`} className="admin-row" data-testid="admin-org">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{o.name}</span>
                <span className="block truncate text-[12.5px] muted">{o.ownerEmail ?? "No manager"} · since {short(o.createdAt)}</span>
              </span>
              <span className="hidden text-end text-[12.5px] muted md:block">
                {o.properties} propert{o.properties === 1 ? "y" : "ies"} · {o.staff} staff · {o.forms30d} forms in 30 days
              </span>
              <span className="text-[13px]">{planByCode(o.plan).name}</span>
              <span className={`pill ${s.cls}`}>{s.label}</span>
              <Icon name="forward" className="ico-s flex-none opacity-50" />
            </Link>
          );
        })}
      </section>
    </>
  );
}
