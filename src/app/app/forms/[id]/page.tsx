import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { GuestAvatar, StatusPill } from "@/components/staff";
import { DOC_LABEL, SOURCE_LABEL } from "@/lib/staff-labels";
import { requireStaff } from "@/lib/auth";
import { countryName } from "@/lib/countries";
import { formatDate, formatDateTime, nightsBetween } from "@/lib/dates";
import { type Dict, DICTIONARIES, dictFor } from "@/lib/i18n";
import type { Language } from "@/lib/domain";
import { inflateGuestDict, flattenGuestDict } from "@/lib/machine-dict";
import { cachedTranslation } from "@/lib/translate";
import { getGuest } from "@/lib/staff";
import { getT } from "@/lib/staff-t";
import { reopenAction } from "../../actions";
import { ConfirmPanel, EditForm, RejectPanel } from "./panels";

async function guestDictFor(lang: string): Promise<Dict> {
  if (lang in DICTIONARIES) return dictFor(lang as Language);
  const strings = await cachedTranslation("guest", lang, flattenGuestDict());
  return strings ? inflateGuestDict(lang, strings) : dictFor("en");
}

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Guest form") };
}

export default async function GuestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string; saved?: string }> }) {
  const session = await requireStaff();
  const { t, lang, locale } = await getT();
  const en = await guestDictFor(lang);
  const { id } = await params;
  const { edit, saved } = await searchParams;
  const g = await getGuest(session, id);
  if (!g) notFound();
  const scanned = (field: string) => g.scannedFields.includes(field);
  const tag = (field: string) => (scanned(field) ? <span className="tag-scan ms-2">{t("Scan")}</span> : null);
  const nights = nightsBetween(g.arrivalDate, g.departureDate);
  const editing = edit === "1" && g.status !== "declared";

  return (
    <>
      <header className="top">
        <Link href="/app/forms" className="round" aria-label={t("Back to guest forms")}><Icon name="back" /></Link>
        <GuestAvatar guest={g} size={52} />
        <div className="order-last min-w-0 basis-full sm:order-none sm:basis-0 sm:flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="h1 text-[22px]">{g.firstNames} {g.lastName}</h1>
            <StatusPill status={g.status} />
          </div>
          <div className="text-xs muted">
            {g.reference && <>{t("Code")} <span className="mono" dir="ltr">{g.reference}</span> · </>}{t("sent {date}", { date: formatDateTime(g.createdAt, locale) })} · {t(SOURCE_LABEL[g.source])}
          </div>
        </div>
        {!editing && g.status !== "declared" && (
          <Link href={`/app/forms/${g.id}?edit=1`} className="btn ms-auto sm:ms-0"><Icon name="edit" className="ico-s" />{t("Edit")}</Link>
        )}
      </header>

      <div className="content">
        {saved && <div className="note n-info" role="status"><Icon name="check" />{t("Changes saved.")}</div>}
        {g.status === "rejected" && g.rejectReason && <div className="note n-bad"><Icon name="close" />{t("Rejected: {reason}", { reason: g.rejectReason })}</div>}

        {editing ? (
          <EditForm guest={g} />
        ) : (
          <div className="split">
            <div className="wide">
              <div className="card" style={{ background: "var(--ink)", color: "#fff" }}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs uppercase tracking-[.06em] text-[#B5B7AE]">{t(DOC_LABEL[g.documentType])} · {countryName(g.nationality, lang)}</div>
                    <div className="text-[22px] font-semibold">{g.lastName} {g.firstNames}</div>
                    <div className="mono text-[13px] text-[var(--brass-light)]" dir="ltr">{g.documentNumber}</div>
                  </div>
                  <div className="flex flex-wrap gap-6 text-[13px]">
                    <div><div className="text-xs text-[#B5B7AE]">{t("Born")}</div><div className="font-medium">{formatDate(g.dateOfBirth, locale, { day: "2-digit", month: "2-digit", year: "numeric" })}</div></div>
                    <div><div className="text-xs text-[#B5B7AE]">{t("Sex")}</div><div className="font-medium">{g.sex}</div></div>
                    <div><div className="text-xs text-[#B5B7AE]">{t("Place of birth")}</div><div className="font-medium">{g.placeOfBirth}</div></div>
                  </div>
                </div>
                <div className="mt-3.5 text-xs text-[#B5B7AE]">
                  {g.scannedFields.length ? t("{n} fields read from the document scan, the rest typed by the guest", { n: g.scannedFields.length }) : t("All fields typed by the guest")}
                </div>
              </div>

              <div className="card">
                <h2 className="h2 mb-3.5">{t("Identity")}</h2>
                <dl className="kv">
                  <dt>{t("Last name")}</dt><dd><bdi>{g.lastName}</bdi>{tag("lastName")}</dd>
                  <dt>{t("First names")}</dt><dd><bdi>{g.firstNames}</bdi>{tag("firstNames")}</dd>
                  <dt>{t("Sex")}</dt><dd>{g.sex === "F" ? t("Female") : t("Male")}{tag("sex")}</dd>
                  <dt>{t("Date of birth")}</dt><dd>{formatDate(g.dateOfBirth, locale, { day: "numeric", month: "long", year: "numeric" })}{tag("dateOfBirth")}</dd>
                  <dt>{t("Place of birth")}</dt><dd><bdi>{g.placeOfBirth}</bdi></dd>
                  <dt>{t("Nationality")}</dt><dd>{countryName(g.nationality, lang)}{tag("nationality")}</dd>
                  <dt>{t("Document")}</dt><dd>{t(DOC_LABEL[g.documentType])} · <span className="mono" dir="ltr">{g.documentNumber}</span>{tag("documentNumber")}</dd>
                </dl>
              </div>

              <div className="card">
                <h2 className="h2 mb-3.5">{t("Stay and official questions")}</h2>
                <dl className="kv">
                  <dt>{t("Stay")}</dt><dd>{formatDate(g.arrivalDate, locale, { weekday: "short", day: "numeric", month: "short" })} → {formatDate(g.departureDate, locale, { weekday: "short", day: "numeric", month: "short", year: "numeric" })} · {nights === 1 ? t("1 night") : t("{n} nights", { n: nights })}</dd>
                  <dt>{t("Room")}</dt><dd>{g.room ? <bdi>{g.room}</bdi> : t("Not set")}</dd>
                  {g.isPrimary && <><dt>{t("Children under 18")}</dt><dd>{g.groupChildren}</dd></>}
                  <dt>{t("Residence")}</dt><dd><bdi>{g.address}</bdi>{lang === "ar" ? "، " : ", "}<bdi>{g.city}</bdi>{lang === "ar" ? "، " : ", "}{countryName(g.countryOfResidence, lang)}</dd>
                  <dt>{t("Occupation")}</dt><dd>{en.occupations[g.occupation as keyof typeof en.occupations] ?? g.occupation}</dd>
                  <dt>{t("Purpose of stay")}</dt><dd>{en.purposes[g.purpose as keyof typeof en.purposes] ?? g.purpose}</dd>
                  <dt>{t("Booked")}</dt><dd>{en.organisations[g.organisation as keyof typeof en.organisations] ?? g.organisation}</dd>
                </dl>
              </div>

              {g.group.length > 0 && (
                <div className="card">
                  <h2 className="h2 mb-2">{t("Same group")}</h2>
                  <div className="list">
                    {g.group.map((m) => (
                      <div key={m.id}>
                        <GuestAvatar guest={m} />
                        <div className="min-w-0 flex-1"><div className="truncate font-medium">{m.firstNames} {m.lastName}</div><div className="text-xs muted">{t(DOC_LABEL[m.documentType])} <span dir="ltr">{m.documentNumber}</span></div></div>
                        <StatusPill status={m.status} />
                        <Link href={`/app/forms/${m.id}`} className="btn btn-sm">{t("Open")}</Link>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="narrow">
              {(g.status === "to_review" || g.status === "rejected") && <ConfirmPanel id={g.id} documentNumber={g.documentNumber} room={g.room} />}
              {g.status === "confirmed" && (
                <div className="card flex flex-col gap-3">
                  <h2 className="h2">{t("Confirmed")}</h2>
                  <p className="text-[13px] muted">{g.confirmedAt ? t("By {who} on {date}.", { who: g.confirmedBy ?? t("staff"), date: formatDateTime(g.confirmedAt, locale) }) : t("By {who}.", { who: g.confirmedBy ?? t("staff") })} {t("This form will go into the next STDN file.")}</p>
                  <div className="flex flex-wrap gap-2">
                    <form action={reopenAction}><input type="hidden" name="id" value={g.id} /><button className="btn btn-sm"><Icon name="undo" className="ico-s" />{t("Undo confirmation")}</button></form>
                    <Link href={`/app/stdn/bulletins?ids=${g.id}`} className="btn btn-sm btn-ghost" data-testid="form-bulletin"><Icon name="print" className="ico-s" />{t("Police bulletin")}</Link>
                  </div>
                </div>
              )}
              {g.status === "declared" && (
                <div className="card flex flex-col gap-2"><h2 className="h2">{t("Declared to STDN")}</h2><p className="text-[13px] muted">{t("This form was included in an STDN file and can no longer be changed.")}</p><Link href={`/app/stdn/bulletins?ids=${g.id}`} className="btn btn-sm btn-ghost self-start"><Icon name="print" className="ico-s" />{t("Police bulletin")}</Link></div>
              )}
              <div className="card flex flex-col gap-2.5">
                <h2 className="h2">{t("Signature")}</h2>
                <div className="sigpad" style={{ height: 130, background: "var(--paper)" }}>
                  <img src={g.signaturePng} alt={t("Signature of {name}", { name: `${g.firstNames} ${g.lastName}` })} className="h-full w-full object-contain" />
                </div>
                <span className="text-xs muted">{t("Sworn statement accepted")} · {formatDateTime(g.swornAt, locale)}</span>
              </div>
              {(g.status === "to_review" || g.status === "confirmed") && <RejectPanel id={g.id} />}
              {g.status === "rejected" && (
                <form action={reopenAction}><input type="hidden" name="id" value={g.id} /><button className="btn btn-block"><Icon name="undo" className="ico-s" />{t("Move back to review")}</button></form>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
