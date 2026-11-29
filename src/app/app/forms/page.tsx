import Link from "next/link";
import { Icon } from "@/components/icons";
import { EmptyState, GuestAvatar, GuestCard, StatusPill } from "@/components/staff";
import { DOC_LABEL, groupLabel, stayLabel } from "@/lib/staff-labels";
import { requireStaff } from "@/lib/auth";
import { countryName } from "@/lib/countries";
import { GUEST_STATUSES, type GuestStatus } from "@/lib/domain";
import { listGuests } from "@/lib/staff";
import { getT } from "@/lib/staff-t";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Guest forms") };
}

const FILTERS: { key: GuestStatus | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "to_review", label: "To review" },
  { key: "confirmed", label: "Confirmed" },
  { key: "declared", label: "Declared" },
  { key: "rejected", label: "Rejected" },
];

function href(status: string, q: string, page = 1) {
  const params = new URLSearchParams();
  if (status !== "all") params.set("status", status);
  if (q) params.set("q", q);
  if (page > 1) params.set("page", String(page));
  const s = params.toString();
  return `/app/forms${s ? `?${s}` : ""}`;
}

export default async function FormsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string }> }) {
  const session = await requireStaff();
  const [sp, { t, lang, locale }] = await Promise.all([searchParams, getT()]);
  const status = (GUEST_STATUSES as readonly string[]).includes(sp.status ?? "") ? (sp.status as GuestStatus) : "all";
  const q = (sp.q ?? "").slice(0, 60);
  const page = Math.max(1, Number(sp.page) || 1);
  const data = await listGuests(session, { status, q, page });
  const total = Object.values(data.byStatus).reduce((a, b) => a + (b ?? 0), 0);

  return (
    <>
      <header className="top">
        <div className="min-w-0 flex-1">
          <div className="text-[13px] muted">{t("{n} forms", { n: total })}</div>
          <h1 className="h1">{t("Guest forms")}</h1>
        </div>
        <form className="search" role="search" action="/app/forms">
          <Icon name="search" />
          {status !== "all" && <input type="hidden" name="status" value={status} />}
          <input name="q" defaultValue={q} placeholder={t("Name, document no. or code")} aria-label={t("Search guests")} />
        </form>
      </header>
      <div className="content">
        <nav className="chips" aria-label={t("Filter by status")}>
          {FILTERS.map((f) => {
            const count = f.key === "all" ? total : data.byStatus[f.key] ?? 0;
            return (
              <Link key={f.key} href={href(f.key, q)} className="chip" aria-current={status === f.key ? "page" : undefined}>
                {t(f.label)} <i>{count}</i>
              </Link>
            );
          })}
        </nav>

        {data.rows.length === 0 ? (
          <EmptyState title={q ? t("No guest matches your search") : t("No forms here yet")} body={q ? t("Try a last name, a document number or a check-in code like DZ-4827.") : t("Forms appear as soon as guests send them.")} />
        ) : (
          <>
            <div className="tbl-wrap guest-table">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>{t("Guest")}</th>
                    <th>{t("Document")}</th>
                    <th>{t("Stay")}</th>
                    <th>{t("Room")}</th>
                    <th>{t("Status")}</th>
                    <th className="end"><span className="sr-only">{t("Actions")}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((g) => (
                    <tr key={g.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <GuestAvatar guest={g} />
                          <div className="min-w-0">
                            <Link href={`/app/forms/${g.id}`} className="font-medium" style={{ color: "var(--ink)" }}>{g.firstNames} {g.lastName}</Link>
                            <div className="text-xs muted">{countryName(g.nationality, lang)}{groupLabel(g, t) ? ` · ${groupLabel(g, t)}` : ""}</div>
                          </div>
                        </div>
                      </td>
                      <td><span className="mono text-[13px]" dir="ltr">{g.documentNumber}</span><div className="text-xs muted">{t(DOC_LABEL[g.documentType])}</div></td>
                      <td>{stayLabel(g, locale)}</td>
                      <td>{g.room || <span className="muted">–</span>}</td>
                      <td><StatusPill status={g.status} /></td>
                      <td className="end">
                        <Link href={`/app/forms/${g.id}`} className={`btn btn-sm ${g.status === "to_review" ? "btn-p" : ""}`}>{g.status === "to_review" ? t("Review") : t("Open")}</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="guest-cards">
              {data.rows.map((g) => <GuestCard key={g.id} guest={g} />)}
            </div>
          </>
        )}

        {data.pages > 1 && (
          <div className="flex items-center justify-between text-[13px] muted">
            <span>{t("Page {page} of {pages}", { page: data.page, pages: data.pages })}</span>
            <div className="flex gap-2">
              {data.page > 1 ? <Link className="btn btn-sm" href={href(status, q, data.page - 1)}>{t("Previous")}</Link> : <span className="btn btn-sm" aria-disabled="true">{t("Previous")}</span>}
              {data.page < data.pages ? <Link className="btn btn-sm" href={href(status, q, data.page + 1)}>{t("Next")}</Link> : <span className="btn btn-sm" aria-disabled="true">{t("Next")}</span>}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
