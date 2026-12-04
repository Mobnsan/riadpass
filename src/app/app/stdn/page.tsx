import Link from "next/link";
import { Icon } from "@/components/icons";
import { EmptyState, GuestAvatar } from "@/components/staff";
import { requireStaff } from "@/lib/auth";
import { countryName } from "@/lib/countries";
import { formatDateTime, isoDateInZone } from "@/lib/dates";
import { DOC_LABEL, stayLabel } from "@/lib/staff-labels";
import { listStdn, type StdnEntry, stdnProperty } from "@/lib/staff";
import { getT } from "@/lib/staff-t";
import { declareAction, undeclareAction } from "../actions";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("STDN declaration") };
}

function GuestLine({ g, lang, locale, t }: { g: StdnEntry; lang: string; locale: string; t: (key: string, vars?: Record<string, string | number>) => string }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <GuestAvatar guest={g} size={36} />
      <div className="min-w-0">
        <Link href={`/app/forms/${g.id}`} className="font-medium" style={{ color: "var(--ink)" }}>{g.firstNames} {g.lastName}</Link>
        <div className="text-xs muted">
          {countryName(g.nationality, lang)} · {t(DOC_LABEL[g.documentType])} <span className="mono" dir="ltr">{g.documentNumber}</span> · {stayLabel(g, locale)}
          {g.room ? ` · ${t("Room {room}", { room: g.room })}` : ""}
        </div>
      </div>
    </div>
  );
}

export default async function StdnPage({ searchParams }: { searchParams: Promise<{ tab?: string; declared?: string; file?: string; undone?: string }> }) {
  const session = await requireStaff();
  const [sp, { t, lang, locale }] = await Promise.all([searchParams, getT()]);
  const tab = sp.tab === "declared" ? "declared" : "ready";
  const [ready, declared, property] = await Promise.all([listStdn(session, "ready"), listStdn(session, "declared"), stdnProperty(session)]);
  const manager = session.role === "manager";
  const readyIds = ready.map((g) => g.id).join(",");
  const batches = new Map<string, StdnEntry[]>();
  for (const g of declared) {
    const key = g.declaredAt ? isoDateInZone(new Date(g.declaredAt)) : "";
    batches.set(key, [...(batches.get(key) ?? []), g]);
  }
  const justDeclared = Number(sp.declared);

  return (
    <>
      <header className="top">
        <div className="min-w-0 flex-1">
          <div className="text-[13px] muted">{property.stdnNumber ? t("Establishment no. {n}", { n: property.stdnNumber }) : property.name}</div>
          <h1 className="h1">{t("STDN declaration")}</h1>
        </div>
      </header>
      <div className="content" data-testid="stdn-page">
        {Number.isFinite(justDeclared) && sp.declared !== undefined && (
          <div className="note n-info" role="status" data-testid="stdn-declared-note">
            <Icon name="check" className="ico-s" />
            <span>{justDeclared === 1 ? t("1 form marked as declared.") : t("{n} forms marked as declared.", { n: justDeclared })}</span>
          </div>
        )}
        {sp.file === "empty" && (
          <div className="note n-warn" role="status">
            <Icon name="alert" className="ico-s" />
            <span>{t("There was nothing to put in the file. The forms may have changed — reload the list.")}</span>
          </div>
        )}
        {sp.undone && (
          <div className="note n-info" role="status">
            <Icon name="undo" className="ico-s" />
            <span>{t("The form is back in the list to declare.")}</span>
          </div>
        )}
        {!property.stdnNumber && (
          <div className="note n-warn" data-testid="stdn-number-missing">
            <Icon name="alert" className="ico-s" />
            <span>
              {t("Your STDN establishment number isn't set yet.")}{" "}
              {manager ? <Link href={`/app/properties/${session.propertyId}#official`}>{t("Add it in the property setup.")}</Link> : t("Ask your manager to add it.")}
            </span>
          </div>
        )}

        <nav className="chips" aria-label={t("Declarations")}>
          <Link href="/app/stdn" className="chip" aria-current={tab === "ready" ? "page" : undefined}>{t("To declare")} <i>{ready.length}</i></Link>
          <Link href="/app/stdn?tab=declared" className="chip" aria-current={tab === "declared" ? "page" : undefined}>{t("Declared")} <i>{declared.length}</i></Link>
        </nav>

        {tab === "ready" ? (
          ready.length === 0 ? (
            <EmptyState title={t("Nothing to declare")} body={t("Confirmed guest forms appear here, ready for the STDN file.")}>
              <Link href="/app/forms?status=to_review" className="btn btn-sm">{t("Forms to review")}</Link>
            </EmptyState>
          ) : (
            <>
              <section className="card flex flex-col gap-4" data-testid="stdn-steps">
                <ol className="stdn-steps">
                  <li>
                    <span className="step-num">1</span>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">{t("Download the STDN file")}</div>
                      <p className="text-[13px] muted">{t("An Excel file in the “Nuitées” format, with the {n} confirmed guests below.", { n: ready.length })}</p>
                    </div>
                    <a href={`/app/stdn/file?ids=${readyIds}`} className="btn btn-p btn-sm" download data-testid="stdn-download">
                      <Icon name="download" className="ico-s" />
                      {t("Download .xlsx")}
                    </a>
                  </li>
                  <li>
                    <span className="step-num">2</span>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">{t("Upload it on the STDN website")}</div>
                      <p className="text-[13px] muted">{t("Sign in to the STDN with your establishment account and import the file.")}</p>
                    </div>
                  </li>
                  <li>
                    <span className="step-num">3</span>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">{t("Mark them as declared")}</div>
                      <p className="text-[13px] muted">{t("Declared forms are locked and won't go into the next file.")}</p>
                    </div>
                    <form action={declareAction}>
                      <input type="hidden" name="ids" value={readyIds} />
                      <button className="btn btn-sm" data-testid="stdn-mark">
                        <Icon name="check" className="ico-s" />
                        {t("Mark {n} as declared", { n: ready.length })}
                      </button>
                    </form>
                  </li>
                </ol>
                <div className="flex flex-wrap items-center gap-2 border-t pt-3" style={{ borderColor: "var(--line-2)" }}>
                  <a href={`/app/stdn/bulletins?ids=${readyIds}`} className="btn btn-sm btn-ghost" data-testid="stdn-bulletins">
                    <Icon name="print" className="ico-s" />
                    {t("Print police bulletins (PDF)")}
                  </a>
                  <span className="text-xs muted">{t("One page per guest, in French and Arabic, with the signature.")}</span>
                </div>
              </section>
              <section className="card list" data-testid="stdn-ready-list">
                {ready.map((g) => (
                  <div key={g.id} className="flex items-center gap-3">
                    <GuestLine g={g} lang={lang} locale={locale} t={t} />
                  </div>
                ))}
              </section>
            </>
          )
        ) : declared.length === 0 ? (
          <EmptyState title={t("Nothing declared yet")} body={t("Forms you mark as declared are kept here so you can download the file again.")} />
        ) : (
          [...batches.entries()].map(([day, guests]) => {
            const ids = guests.map((g) => g.id).join(",");
            return (
              <section key={day} className="card flex flex-col gap-3" data-testid="stdn-batch">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="min-w-0 flex-[1_1_100%] sm:flex-1">
                    <div className="font-medium">{guests[0].declaredAt ? formatDateTime(guests[0].declaredAt, locale) : t("Declared")}</div>
                    <div className="text-xs muted">{guests.length === 1 ? t("1 guest") : t("{n} guests", { n: guests.length })}</div>
                  </div>
                  <a href={`/app/stdn/file?ids=${ids}`} className="btn btn-sm" download>
                    <Icon name="download" className="ico-s" />
                    {t("Download again")}
                  </a>
                  <a href={`/app/stdn/bulletins?ids=${ids}`} className="btn btn-sm btn-ghost">
                    <Icon name="print" className="ico-s" />
                    {t("Bulletins")}
                  </a>
                </div>
                <div className="list">
                  {guests.map((g) => (
                    <div key={g.id} className="flex items-center gap-3">
                      <GuestLine g={g} lang={lang} locale={locale} t={t} />
                      {manager && (
                        <form action={undeclareAction}>
                          <input type="hidden" name="id" value={g.id} />
                          <button className="btn btn-sm btn-ghost" title={t("Put back in the list to declare")}>{t("Undo")}</button>
                        </form>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          })
        )}
      </div>
    </>
  );
}
