import Link from "next/link";
import { formatDay } from "@/lib/dates";
import { planByCode } from "@/lib/plans";
import { listSupportRequests, SUPPORT_TOPICS } from "@/lib/privacy";
import { setRequestDoneAction } from "../actions";

export const metadata = { title: "Messages" };

const URGENT = new Set(["access", "correction", "deletion", "emails"]);

export default async function AdminRequests() {
  const requests = await listSupportRequests();
  const open = requests.filter((r) => r.status === "open");
  return (
    <>
      <div>
        <h1 className="h1">Messages</h1>
        <p className="text-[14px] muted">From the contact form. Data requests come first, then Pro and Scale customers. Answer by email, then mark as done.</p>
      </div>
      <p className="text-[14px]"><b>{open.length}</b> open · {requests.length - open.length} done</p>
      <section className="flex flex-col gap-3" data-testid="admin-requests">
        {requests.length === 0 && <p className="card text-[14px] muted">No messages yet.</p>}
        {requests.map((r) => (
          <article key={r.id} className="card flex flex-col gap-2" style={r.status === "done" ? { opacity: 0.7 } : undefined}>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`pill ${URGENT.has(r.topic) ? "s-to_review" : "s-mute"}`}>{SUPPORT_TOPICS[r.topic]}</span>
              {r.plan && <span className="pill s-mute">{planByCode(r.plan).name}</span>}
              <span className="text-[12.5px] muted">{formatDay(r.createdAt)} · ref <span className="mono">{r.id.slice(0, 8).toUpperCase()}</span></span>
              <form action={setRequestDoneAction} className="ms-auto">
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="done" value={r.status === "open" ? "1" : "0"} />
                <button className="btn btn-sm">{r.status === "open" ? "Mark as done" : "Reopen"}</button>
              </form>
            </div>
            <div className="text-[14px]">
              <b>{r.name}</b> · <a href={`mailto:${r.email}`}>{r.email}</a>
              {r.organizationId && <> · <Link href={`/admin/${r.organizationId}`}>{r.organizationName}</Link></>}
            </div>
            <p className="whitespace-pre-wrap text-[14px]">{r.message}</p>
          </article>
        ))}
      </section>
    </>
  );
}
