import Link from "next/link";
import { Icon } from "@/components/icons";
import { EmptyState, GuestAvatar, GuestCard, StatusPill } from "@/components/staff";
import { groupLabel, SOURCE_LABEL } from "@/lib/staff-labels";
import { requireStaff } from "@/lib/auth";
import { maybePurgeExpiredData } from "@/lib/privacy";
import { countryName } from "@/lib/countries";
import { formatDate, formatDateTime } from "@/lib/dates";
import { DOC_LABEL } from "@/lib/staff-labels";
import { propertySetupProgress } from "@/lib/accounts";
import { getTodayOverview, recentActivity } from "@/lib/staff";
import { getT } from "@/lib/staff-t";
import type { Translate } from "@/lib/ui-lang";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Today") };
}

function activityText(t: Translate, action: string, d: Record<string, unknown>, who: string | null): string {
  const person = who ?? t("Someone");
  switch (action) {
    case "form_submitted":
      return Number(d.adults) > 1
        ? t("{name} sent {n} forms", { name: String(d.name ?? t("A guest")), n: Number(d.adults) })
        : t("{name} sent a form", { name: String(d.name ?? t("A guest")) });
    case "form_confirmed":
      return t("{who} confirmed a form", { who: person });
    case "form_rejected":
      return t("{who} rejected a form", { who: person });
    case "link_created":
      return t("{who} created a link for {label}", { who: person, label: String(d.label ?? t("a guest")) });
    case "qr_regenerated":
      return t("{who} replaced the reception QR code", { who: person });
    default:
      return action;
  }
}

function greeting(t: Translate): string {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Africa/Casablanca" }).format(new Date()));
  return hour < 12 ? t("Good morning") : hour < 18 ? t("Good afternoon") : t("Good evening");
}

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ password?: string; welcome?: string }> }) {
  const flags = await searchParams;
  const session = await requireStaff();
  await maybePurgeExpiredData();
  const [overview, activity, { t, locale, lang }, setup] = await Promise.all([getTodayOverview(session), recentActivity(session), getT(), propertySetupProgress(session)]);
  const firstName = session.name.split(" ")[0];
  const arrivingReady = overview.arriving.filter((g) => g.status !== "to_review").length;

  return (
    <>
      <header className="top">
        <div className="min-w-[13rem] flex-1">
          <div className="text-[13px] muted">{formatDate(overview.today, locale, { weekday: "long", day: "numeric", month: "long" })}</div>
          <h1 className="h1">{greeting(t)}, {firstName}</h1>
        </div>
        <Link href="/app/share" className="btn btn-p"><Icon name="link" className="ico-s" />{t("Share check-in")}</Link>
      </header>
      <div className="content">
        {flags.password === "reset" && (
          <div className="note n-info" role="status" data-testid="reset-done"><Icon name="check" />{t("Your new password is saved. You're logged in.")}</div>
        )}
        {setup && setup.done < setup.total && (
          <Link href={`/app/properties/${setup.propertyId}`} className="card flex items-center gap-3 no-underline" style={{ color: "inherit" }} data-testid="setup-banner">
            <span className="av"><Icon name="building" /></span>
            <div className="min-w-0 flex-1">
              <div className="font-medium">{t("Finish setting up {name}", { name: setup.name })}</div>
              <div className="text-[13px] muted">{t("{done} of {total} done", { done: setup.done, total: setup.total })} · {t("Add photos, a description, times and contact details for your guests.")}</div>
              <div className="setup-progress mt-2"><span style={{ width: `${Math.round((setup.done / setup.total) * 100)}%` }} /></div>
            </div>
            <Icon name="forward" className="ico-s flip-rtl" />
          </Link>
        )}
        <div className="kpis">
          <Link href="/app/forms?status=to_review" className="kpi green">
            <span className="text-[13px] muted">{t("To review")}</span>
            <span className="v" data-testid="kpi-review">{overview.toReview.length}</span>
            <span className="text-xs muted">{overview.toReview.length ? t("oldest {date}", { date: formatDateTime(overview.toReview[0].createdAt, locale) }) : t("all caught up")}</span>
          </Link>
          <div className="kpi">
            <span className="text-[13px] muted">{t("Arriving today")}</span>
            <span className="v">{overview.arriving.length}</span>
            <span className="text-xs muted">{t("{n} confirmed", { n: arrivingReady })}</span>
          </div>
          <div className="kpi">
            <span className="text-[13px] muted">{t("Leaving today")}</span>
            <span className="v">{overview.departing.length}</span>
            <span className="text-xs muted">{t("guests")}</span>
          </div>
          <div className="kpi">
            <span className="text-[13px] muted">{t("In the riad tonight")}</span>
            <span className="v">{overview.inHouse}</span>
            <span className="text-xs muted">{t("{n} links waiting", { n: overview.linksOpen })}</span>
          </div>
        </div>

        <div className="split">
          <section className="wide" aria-labelledby="review-title">
            <div className="flex items-center justify-between">
              <h2 id="review-title" className="h2">{t("Waiting for your check")}</h2>
              <Link href="/app/forms" className="text-[13px] font-medium">{t("See all forms")}</Link>
            </div>
            {overview.toReview.length === 0 ? (
              <EmptyState title={t("Nothing to review")} body={t("New forms from guests appear here. Share a link or the reception QR code to get started.")}>
                <Link href="/app/share" className="btn btn-sm btn-soft mt-2">{t("Share check-in")}</Link>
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
                            {g.firstNames} {g.lastName} {groupLabel(g, t) && <span className="text-xs muted">{groupLabel(g, t)}</span>}
                          </div>
                          <div className="truncate text-xs muted">
                            {countryName(g.nationality, lang)} · {t(DOC_LABEL[g.documentType])} <span dir="ltr">{g.documentNumber}</span> · {formatDate(g.arrivalDate, locale)} → {formatDate(g.departureDate, locale)}
                          </div>
                        </div>
                        <span className="hidden text-xs muted lg:inline">{t(SOURCE_LABEL[g.source])} · {formatDateTime(g.createdAt, locale)}</span>
                        <Link href={`/app/forms/${g.id}`} className="btn btn-sm btn-p">{t("Review")}</Link>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="guest-cards">
                  {overview.toReview.map((g) => (
                    <GuestCard key={g.id} guest={g} action={<Link href={`/app/forms/${g.id}`} className="btn btn-sm btn-p">{t("Review")}</Link>} />
                  ))}
                </div>
              </>
            )}
          </section>

          <aside className="narrow">
            <div className="card flex flex-col gap-1">
              <div className="flex items-center justify-between"><h2 className="h2">{t("Arriving today")}</h2><span className="pill s-mute">{overview.arriving.length}</span></div>
              {overview.arriving.length === 0 ? (
                <p className="py-3 text-[13px] muted">{t("No arrivals with a form yet.")}</p>
              ) : (
                <div className="list text-[13px]">
                  {overview.arriving.map((g) => (
                    <Link key={g.id} href={`/app/forms/${g.id}`} className="text-inherit no-underline" style={{ color: "inherit" }}>
                      <span className="min-w-0 flex-1 truncate font-medium">{g.firstNames} {g.lastName}</span>
                      {g.room && <span className="muted">{t("Rm {room}", { room: g.room })}</span>}
                      <StatusPill status={g.status} />
                    </Link>
                  ))}
                </div>
              )}
            </div>
            <div className="card flex flex-col gap-1">
              <div className="flex items-center justify-between"><h2 className="h2">{t("Leaving today")}</h2><span className="pill s-mute">{overview.departing.length}</span></div>
              {overview.departing.length === 0 ? (
                <p className="py-3 text-[13px] muted">{t("No departures today.")}</p>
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
                <h2 className="h2">{t("Recent activity")}</h2>
                <div className="list text-[13px]">
                  {activity.map((a, i) => (
                    <div key={i}>
                      <span className="min-w-0 flex-1">{activityText(t, a.action, a.detail, a.user_name)}</span>
                      <span className="whitespace-nowrap text-xs muted">{formatDateTime(a.created_at, locale)}</span>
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
