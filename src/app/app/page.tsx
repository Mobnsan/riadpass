import Link from "next/link";
import { Icon } from "@/components/icons";
import { EmptyState, GuestAvatar, GuestCard, groupLabel, SOURCE_LABEL, StatusPill } from "@/components/staff";
import { requireStaff } from "@/lib/auth";
import { countryName } from "@/lib/countries";
import { formatDate, formatDateTime } from "@/lib/dates";
import { DOC_LABEL } from "@/components/staff";
import { getTodayOverview, recentActivity } from "@/lib/staff";

export const metadata = { title: "Today" };

const ACTIVITY_TEXT: Record<string, (d: Record<string, unknown>, who: string | null) => string> = {
  form_submitted: (d) => `${String(d.name ?? "A guest")} sent ${Number(d.adults) > 1 ? `${d.adults} forms` : "a form"}`,
  form_confirmed: (_d, who) => `${who ?? "Someone"} confirmed a form`,
  form_rejected: (_d, who) => `${who ?? "Someone"} rejected a form`,
  link_created: (d, who) => `${who ?? "Someone"} created a link for ${String(d.label ?? "a guest")}`,
  qr_regenerated: (_d, who) => `${who ?? "Someone"} replaced the reception QR code`,
};

function greeting(): string {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Africa/Casablanca" }).format(new Date()));
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ password?: string; welcome?: string }> }) {
  const flags = await searchParams;
  const session = await requireStaff();
  const [overview, activity] = await Promise.all([getTodayOverview(session), recentActivity(session)]);
  const firstName = session.name.split(" ")[0];
  const arrivingReady = overview.arriving.filter((g) => g.status !== "to_review").length;

  return (
    <>
      <header className="top">
        <div className="min-w-0 flex-1">
          <div className="text-[13px] muted">{formatDate(overview.today, "en-GB", { weekday: "long", day: "numeric", month: "long" })}</div>
          <h1 className="h1">{greeting()}, {firstName}</h1>
        </div>
        <Link href="/app/share" className="btn btn-p"><Icon name="link" className="ico-s" />Share check-in</Link>
      </header>
      <div className="content">
        {flags.password === "reset" && (
          <div className="note n-info" role="status" data-testid="reset-done"><Icon name="check" />Your new password is saved. You&apos;re logged in.</div>
        )}
        <div className="kpis">
          <Link href="/app/forms?status=to_review" className="kpi green">
            <span className="text-[13px] muted">To review</span>
            <span className="v" data-testid="kpi-review">{overview.toReview.length}</span>
            <span className="text-xs muted">{overview.toReview.length ? `oldest ${formatDateTime(overview.toReview[0].createdAt)}` : "all caught up"}</span>
          </Link>
          <div className="kpi">
            <span className="text-[13px] muted">Arriving today</span>
            <span className="v">{overview.arriving.length}</span>
            <span className="text-xs muted">{arrivingReady} confirmed</span>
          </div>
          <div className="kpi">
            <span className="text-[13px] muted">Leaving today</span>
            <span className="v">{overview.departing.length}</span>
            <span className="text-xs muted">guests</span>
          </div>
          <div className="kpi">
            <span className="text-[13px] muted">In the riad tonight</span>
            <span className="v">{overview.inHouse}</span>
            <span className="text-xs muted">{overview.linksOpen} links waiting</span>
          </div>
        </div>

        <div className="split">
          <section className="wide" aria-labelledby="review-title">
            <div className="flex items-center justify-between">
              <h2 id="review-title" className="h2">Waiting for your check</h2>
              <Link href="/app/forms" className="text-[13px] font-medium">See all forms</Link>
            </div>
            {overview.toReview.length === 0 ? (
              <EmptyState title="Nothing to review" body="New forms from guests appear here. Share a link or the reception QR code to get started.">
                <Link href="/app/share" className="btn btn-sm btn-soft mt-2">Share check-in</Link>
              </EmptyState>
            ) : (
              <>
                <div className="card guest-table" style={{ padding: "6px 20px" }}>
                  <div className="list">
                    {overview.toReview.map((g) => (
                      <div key={g.id}>
                        <GuestAvatar guest={g} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">
                            {g.firstNames} {g.lastName} {groupLabel(g) && <span className="text-xs muted">{groupLabel(g)}</span>}
                          </div>
                          <div className="truncate text-xs muted">
                            {countryName(g.nationality, "en")} · {DOC_LABEL[g.documentType]} {g.documentNumber} · {formatDate(g.arrivalDate)} → {formatDate(g.departureDate)}
                          </div>
                        </div>
                        <span className="hidden text-xs muted lg:inline">{SOURCE_LABEL[g.source]} · {formatDateTime(g.createdAt)}</span>
                        <Link href={`/app/forms/${g.id}`} className="btn btn-sm btn-p">Review</Link>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="guest-cards">
                  {overview.toReview.map((g) => (
                    <GuestCard key={g.id} guest={g} action={<Link href={`/app/forms/${g.id}`} className="btn btn-sm btn-p">Review</Link>} />
                  ))}
                </div>
              </>
            )}
          </section>

          <aside className="narrow">
            <div className="card flex flex-col gap-1">
              <div className="flex items-center justify-between"><h2 className="h2">Arriving today</h2><span className="pill s-mute">{overview.arriving.length}</span></div>
              {overview.arriving.length === 0 ? (
                <p className="py-3 text-[13px] muted">No arrivals with a form yet.</p>
              ) : (
                <div className="list text-[13px]">
                  {overview.arriving.map((g) => (
                    <Link key={g.id} href={`/app/forms/${g.id}`} className="text-inherit no-underline" style={{ color: "inherit" }}>
                      <span className="min-w-0 flex-1 truncate font-medium">{g.firstNames} {g.lastName}</span>
                      {g.room && <span className="muted">Rm {g.room}</span>}
                      <StatusPill status={g.status} />
                    </Link>
                  ))}
                </div>
              )}
            </div>
            <div className="card flex flex-col gap-1">
              <div className="flex items-center justify-between"><h2 className="h2">Leaving today</h2><span className="pill s-mute">{overview.departing.length}</span></div>
              {overview.departing.length === 0 ? (
                <p className="py-3 text-[13px] muted">No departures today.</p>
              ) : (
                <div className="list text-[13px]">
                  {overview.departing.map((g) => (
                    <Link key={g.id} href={`/app/forms/${g.id}`} className="text-inherit no-underline" style={{ color: "inherit" }}>
                      <span className="min-w-0 flex-1 truncate font-medium">{g.firstNames} {g.lastName}</span>
                      <StatusPill status={g.status} />
                    </Link>
                  ))}
                </div>
              )}
            </div>
            {activity.length > 0 && (
              <div className="card flex flex-col gap-1">
                <h2 className="h2">Recent activity</h2>
                <div className="list text-[13px]">
                  {activity.map((a, i) => (
                    <div key={i}>
                      <span className="min-w-0 flex-1">{(ACTIVITY_TEXT[a.action] ?? (() => a.action))(a.detail, a.user_name)}</span>
                      <span className="whitespace-nowrap text-xs muted">{formatDateTime(a.created_at)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </>
  );
}
