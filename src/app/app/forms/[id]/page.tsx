import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { DOC_LABEL, GuestAvatar, SOURCE_LABEL, StatusPill } from "@/components/staff";
import { requireStaff } from "@/lib/auth";
import { countryName } from "@/lib/countries";
import { formatDate, formatDateTime, nightsBetween } from "@/lib/dates";
import { dictFor } from "@/lib/i18n";
import { getGuest } from "@/lib/staff";
import { reopenAction } from "../../actions";
import { ConfirmPanel, EditForm, RejectPanel } from "./panels";

export const metadata = { title: "Guest form" };

const en = dictFor("en");

export default async function GuestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string; saved?: string }> }) {
  const session = await requireStaff();
  const { id } = await params;
  const { edit, saved } = await searchParams;
  const g = await getGuest(session, id);
  if (!g) notFound();
  const scanned = (field: string) => g.scannedFields.includes(field);
  const tag = (field: string) => (scanned(field) ? <span className="tag-scan ms-2">Scan</span> : null);
  const nights = nightsBetween(g.arrivalDate, g.departureDate);
  const editing = edit === "1" && g.status !== "declared";

  return (
    <>
      <header className="top">
        <Link href="/app/forms" className="round" aria-label="Back to guest forms"><Icon name="back" /></Link>
        <GuestAvatar guest={g} size={52} />
        <div className="order-last min-w-0 basis-full sm:order-none sm:basis-0 sm:flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="h1 text-[22px]">{g.firstNames} {g.lastName}</h1>
            <StatusPill status={g.status} />
          </div>
          <div className="text-xs muted">
            {g.reference && <>Code <span className="mono">{g.reference}</span> · </>}sent {formatDateTime(g.createdAt)} · {SOURCE_LABEL[g.source]}
          </div>
        </div>
        {!editing && g.status !== "declared" && (
          <Link href={`/app/forms/${g.id}?edit=1`} className="btn ms-auto sm:ms-0"><Icon name="edit" className="ico-s" />Edit</Link>
        )}
      </header>

      <div className="content">
        {saved && <div className="note n-info" role="status"><Icon name="check" />Changes saved.</div>}
        {g.status === "rejected" && g.rejectReason && <div className="note n-bad"><Icon name="close" />Rejected: {g.rejectReason}</div>}

        {editing ? (
          <EditForm guest={g} />
        ) : (
          <div className="split">
            <div className="wide">
              <div className="card" style={{ background: "var(--ink)", color: "#fff" }}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs uppercase tracking-[.06em] text-[#B5B7AE]">{DOC_LABEL[g.documentType]} · {countryName(g.nationality, "en")}</div>
                    <div className="text-[22px] font-semibold">{g.lastName} {g.firstNames}</div>
                    <div className="mono text-[13px] text-[var(--brass-light)]">{g.documentNumber}</div>
                  </div>
                  <div className="flex flex-wrap gap-6 text-[13px]">
                    <div><div className="text-xs text-[#B5B7AE]">Born</div><div className="font-medium">{formatDate(g.dateOfBirth, "en-GB", { day: "2-digit", month: "2-digit", year: "numeric" })}</div></div>
                    <div><div className="text-xs text-[#B5B7AE]">Sex</div><div className="font-medium">{g.sex}</div></div>
                    <div><div className="text-xs text-[#B5B7AE]">Place of birth</div><div className="font-medium">{g.placeOfBirth}</div></div>
                  </div>
                </div>
                <div className="mt-3.5 text-xs text-[#B5B7AE]">
                  {g.scannedFields.length ? `${g.scannedFields.length} fields read from the document scan, the rest typed by the guest` : "All fields typed by the guest"}
                </div>
              </div>

              <div className="card">
                <h2 className="h2 mb-3.5">Identity</h2>
                <dl className="kv">
                  <dt>Last name</dt><dd>{g.lastName}{tag("lastName")}</dd>
                  <dt>First names</dt><dd>{g.firstNames}{tag("firstNames")}</dd>
                  <dt>Sex</dt><dd>{g.sex === "F" ? "Female" : "Male"}{tag("sex")}</dd>
                  <dt>Date of birth</dt><dd>{formatDate(g.dateOfBirth, "en-GB", { day: "numeric", month: "long", year: "numeric" })}{tag("dateOfBirth")}</dd>
                  <dt>Place of birth</dt><dd>{g.placeOfBirth}</dd>
                  <dt>Nationality</dt><dd>{countryName(g.nationality, "en")}{tag("nationality")}</dd>
                  <dt>Document</dt><dd>{DOC_LABEL[g.documentType]} · <span className="mono">{g.documentNumber}</span>{tag("documentNumber")}</dd>
                </dl>
              </div>

              <div className="card">
                <h2 className="h2 mb-3.5">Stay and official questions</h2>
                <dl className="kv">
                  <dt>Stay</dt><dd>{formatDate(g.arrivalDate, "en-GB", { weekday: "short", day: "numeric", month: "short" })} → {formatDate(g.departureDate, "en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })} · {nights} night{nights === 1 ? "" : "s"}</dd>
                  <dt>Room</dt><dd>{g.room || "Not set"}</dd>
                  {g.isPrimary && <><dt>Children under 18</dt><dd>{g.groupChildren}</dd></>}
                  <dt>Residence</dt><dd>{g.address}, {g.city}, {countryName(g.countryOfResidence, "en")}</dd>
                  <dt>Occupation</dt><dd>{en.occupations[g.occupation as keyof typeof en.occupations] ?? g.occupation}</dd>
                  <dt>Purpose of stay</dt><dd>{en.purposes[g.purpose as keyof typeof en.purposes] ?? g.purpose}</dd>
                  <dt>Booked</dt><dd>{en.organisations[g.organisation as keyof typeof en.organisations] ?? g.organisation}</dd>
                </dl>
              </div>

              {g.group.length > 0 && (
                <div className="card">
                  <h2 className="h2 mb-2">Same group</h2>
                  <div className="list">
                    {g.group.map((m) => (
                      <div key={m.id}>
                        <GuestAvatar guest={m} />
                        <div className="min-w-0 flex-1"><div className="truncate font-medium">{m.firstNames} {m.lastName}</div><div className="text-xs muted">{DOC_LABEL[m.documentType]} {m.documentNumber}</div></div>
                        <StatusPill status={m.status} />
                        <Link href={`/app/forms/${m.id}`} className="btn btn-sm">Open</Link>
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
                  <h2 className="h2">Confirmed</h2>
                  <p className="text-[13px] muted">By {g.confirmedBy ?? "staff"} {g.confirmedAt ? `on ${formatDateTime(g.confirmedAt)}` : ""}. This form will go into the next STDN file.</p>
                  <form action={reopenAction}><input type="hidden" name="id" value={g.id} /><button className="btn btn-sm"><Icon name="undo" className="ico-s" />Undo confirmation</button></form>
                </div>
              )}
              {g.status === "declared" && (
                <div className="card flex flex-col gap-2"><h2 className="h2">Declared to STDN</h2><p className="text-[13px] muted">This form was included in an STDN file and can no longer be changed.</p></div>
              )}
              <div className="card flex flex-col gap-2.5">
                <h2 className="h2">Signature</h2>
                <div className="sigpad" style={{ height: 130, background: "var(--paper)" }}>
                  <img src={g.signaturePng} alt={`Signature of ${g.firstNames} ${g.lastName}`} className="h-full w-full object-contain" />
                </div>
                <span className="text-xs muted">Sworn statement accepted · {formatDateTime(g.swornAt)}</span>
              </div>
              {(g.status === "to_review" || g.status === "confirmed") && <RejectPanel id={g.id} />}
              {g.status === "rejected" && (
                <form action={reopenAction}><input type="hidden" name="id" value={g.id} /><button className="btn btn-block"><Icon name="undo" className="ico-s" />Move back to review</button></form>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
