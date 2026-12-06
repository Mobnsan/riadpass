import Link from "next/link";
import QRCode from "qrcode";
import { Icon } from "@/components/icons";
import { requireStaff } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { getPropertySummary, listLinks } from "@/lib/staff";
import { appOrigin } from "@/lib/url";
import { getT } from "@/lib/staff-t";
import { revokeLinkAction } from "../actions";
import { CopyButton, NewLinkForm, ReplaceQrButton } from "./parts";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Share check-in") };
}

const STATE_LABEL = { sent: "Sent", opened: "Opened", used: "Form sent", expired: "Expired", revoked: "Cancelled", active: "Active" } as const;

export default async function SharePage() {
  const session = await requireStaff();
  const [links, property, origin, { t, locale }] = await Promise.all([listLinks(session), getPropertySummary(session), appOrigin(), getT()]);
  const qrUrl = `${origin}/c/${links.qr.token}`;
  const qrSvg = await QRCode.toString(qrUrl, { type: "svg", margin: 1, color: { dark: "#1B1D17", light: "#FFFFFF" }, errorCorrectionLevel: "M" });

  return (
    <>
      <header className="top">
        <div className="min-w-0 flex-1">
          <div className="text-[13px] muted">{t("Two ways for guests to start")}</div>
          <h1 className="h1">{t("Share check-in")}</h1>
        </div>
      </header>
      <div className="content">
        <div className="split">
          <div className="wide">
            <section className="card flex flex-col gap-4" aria-labelledby="personal">
              <div className="flex items-center gap-3.5">
                <span className="av" style={{ width: 46, height: 46 }}><Icon name="link" /></span>
                <div>
                  <h2 id="personal" className="h2">{t("Personal link")}</h2>
                  <p className="text-[13px] muted">{t("For one booking. Works once. Send it from your own WhatsApp or email.")}</p>
                </div>
              </div>
              <NewLinkForm origin={origin} defaultDays={property.linkExpiryDays} />
            </section>

            <section className="card" aria-labelledby="recent" style={{ padding: "8px 20px" }}>
              <h2 id="recent" className="h2 pt-3">{t("Recent links")}</h2>
              {links.personal.length === 0 ? (
                <p className="py-4 text-[13px] muted">{t("No personal links yet.")}</p>
              ) : (
                <div className="list">
                  {links.personal.map((l) => (
                    <div key={l.id} className="flex-wrap">
                      <div className="min-w-0 flex-[1_1_220px]">
                        <div className="truncate font-medium">{l.label || t("Guest")}</div>
                        <div className="text-xs muted">
                          {formatDateTime(l.createdAt, locale)}
                          {l.createdBy ? ` · ${l.createdBy}` : ""}
                          {l.expiresAt && l.state !== "used" ? ` · ${t("until {date}", { date: formatDateTime(l.expiresAt, locale) })}` : ""}
                        </div>
                      </div>
                      <span className={`pill s-${l.state}`}>{t(STATE_LABEL[l.state])}</span>
                      {(l.state === "sent" || l.state === "opened") && (
                        <div className="flex gap-1.5">
                          <CopyButton text={`${origin}/c/${l.token}`} small />
                          <form action={revokeLinkAction}>
                            <input type="hidden" name="id" value={l.id} />
                            <button className="btn btn-sm btn-ghost" aria-label={t("Cancel link for {label}", { label: l.label })}>{t("Cancel")}</button>
                          </form>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <aside className="narrow">
            <section className="card flex flex-col gap-3.5" style={{ padding: 14 }} aria-labelledby="qr">
              <div className="overflow-hidden rounded-[20px] bg-white" style={{ boxShadow: "0 16px 40px rgba(27,29,23,.12)" }}>
                <div className="relative h-[140px]">
                  <img src={property.coverImage || "/photos/courtyard-pool.jpg"} alt="" className="h-full w-full object-cover" />
                  <span className="photo-pill absolute bottom-3 left-3">{property.name}</span>
                </div>
                <div className="flex flex-col items-center gap-2 p-4 text-center">
                  <h2 id="qr" className="font-medium">{t("Check in from your phone")}</h2>
                  <div className="h-[170px] w-[170px]" role="img" aria-label={t("Reception QR code")} dangerouslySetInnerHTML={{ __html: qrSvg }} />
                  <span className="text-xs muted">FR · EN · ES · العربية · {t("no app needed")}</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href="/app/share/poster" className="btn btn-p flex-1" target="_blank"><Icon name="print" className="ico-s" />{t("Print poster")}</Link>
                <CopyButton text={qrUrl} label={t("Copy URL")} className="flex-1" />
              </div>
              <Link href={`/c/${links.qr.token}`} className="btn btn-soft"><Icon name="tablet" className="ico-s" />{t("Check in a guest on this device")}</Link>
              <p className="text-xs muted">
                {t("One code for everyone. Each scan opens a new private form, and every QR form waits for your check.")}{" "}
                {links.qrFormsThisWeek === 1 ? t("1 form this week.") : t("{n} forms this week.", { n: links.qrFormsThisWeek })}
              </p>
              {session.role === "manager" ? <ReplaceQrButton /> : <p className="text-xs muted">{t("Only a manager can replace the QR code.")}</p>}
            </section>
          </aside>
        </div>
      </div>
    </>
  );
}
