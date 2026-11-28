import Link from "next/link";
import QRCode from "qrcode";
import { Icon } from "@/components/icons";
import { requireStaff } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { getPropertySummary, listLinks } from "@/lib/staff";
import { appOrigin } from "@/lib/url";
import { revokeLinkAction } from "../actions";
import { CopyButton, NewLinkForm, ReplaceQrButton } from "./parts";

export const metadata = { title: "Share check-in" };

const STATE_LABEL = { sent: "Sent", opened: "Opened", used: "Form sent", expired: "Expired", revoked: "Cancelled", active: "Active" } as const;

export default async function SharePage() {
  const session = await requireStaff();
  const [links, property, origin] = await Promise.all([listLinks(session), getPropertySummary(session), appOrigin()]);
  const qrUrl = `${origin}/c/${links.qr.token}`;
  const qrSvg = await QRCode.toString(qrUrl, { type: "svg", margin: 1, color: { dark: "#1B1D17", light: "#FFFFFF" }, errorCorrectionLevel: "M" });

  return (
    <>
      <header className="top">
        <div className="min-w-0 flex-1">
          <div className="text-[13px] muted">Two ways for guests to start</div>
          <h1 className="h1">Share check-in</h1>
        </div>
      </header>
      <div className="content">
        <div className="split">
          <div className="wide">
            <section className="card flex flex-col gap-4" aria-labelledby="personal">
              <div className="flex items-center gap-3.5">
                <span className="av" style={{ width: 46, height: 46 }}><Icon name="link" /></span>
                <div>
                  <h2 id="personal" className="h2">Personal link</h2>
                  <p className="text-[13px] muted">For one booking. Works once. Send it from your own WhatsApp or email.</p>
                </div>
              </div>
              <NewLinkForm origin={origin} defaultDays={property.linkExpiryDays} />
            </section>

            <section className="card" aria-labelledby="recent" style={{ padding: "8px 20px" }}>
              <h2 id="recent" className="h2 pt-3">Recent links</h2>
              {links.personal.length === 0 ? (
                <p className="py-4 text-[13px] muted">No personal links yet.</p>
              ) : (
                <div className="list">
                  {links.personal.map((l) => (
                    <div key={l.id} className="flex-wrap">
                      <div className="min-w-0 flex-[1_1_220px]">
                        <div className="truncate font-medium">{l.label || "Guest"}</div>
                        <div className="text-xs muted">
                          {formatDateTime(l.createdAt)}
                          {l.createdBy ? ` · ${l.createdBy}` : ""}
                          {l.expiresAt && l.state !== "used" ? ` · until ${formatDateTime(l.expiresAt)}` : ""}
                        </div>
                      </div>
                      <span className={`pill s-${l.state}`}>{STATE_LABEL[l.state]}</span>
                      {(l.state === "sent" || l.state === "opened") && (
                        <div className="flex gap-1.5">
                          <CopyButton text={`${origin}/c/${l.token}`} small />
                          <form action={revokeLinkAction}>
                            <input type="hidden" name="id" value={l.id} />
                            <button className="btn btn-sm btn-ghost" aria-label={`Cancel link for ${l.label}`}>Cancel</button>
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
                  <h2 id="qr" className="font-medium">Check in from your phone</h2>
                  <div className="h-[170px] w-[170px]" role="img" aria-label="Reception QR code" dangerouslySetInnerHTML={{ __html: qrSvg }} />
                  <span className="text-xs muted">FR · EN · ES · العربية · no app needed</span>
                </div>
              </div>
              <div className="flex gap-2">
                <Link href="/app/share/poster" className="btn btn-p flex-1" target="_blank"><Icon name="print" className="ico-s" />Print poster</Link>
                <CopyButton text={qrUrl} label="Copy URL" />
              </div>
              <Link href={`/c/${links.qr.token}`} className="btn btn-soft"><Icon name="tablet" className="ico-s" />Check in a guest on this device</Link>
              <p className="text-xs muted">
                One code for everyone. Each scan opens a new private form, and every QR form waits for your check. {links.qrFormsThisWeek} form{links.qrFormsThisWeek === 1 ? "" : "s"} this week.
              </p>
              <ReplaceQrButton />
            </section>
          </aside>
        </div>
      </div>
    </>
  );
}
