import Link from "next/link";
import QRCode from "qrcode";
import { Icon } from "@/components/icons";
import { requireStaff } from "@/lib/auth";
import { getPropertySummary, listLinks } from "@/lib/staff";
import { appOrigin } from "@/lib/url";
import { getT } from "@/lib/staff-t";
import { PrintButton } from "./PrintButton";

export const metadata = { title: "QR poster" };

const STYLES = {
  photo: { label: "With photo", note: "Uses your cover photo. Best on a colour printer." },
  plain: { label: "No photo", note: "Lighter on ink. Good for any printer." },
} as const;
const SIZES = { a4: { label: "A4", page: "A4 portrait" }, a5: { label: "A5", page: "A5 portrait" } } as const;
type Style = keyof typeof STYLES;
type Size = keyof typeof SIZES;

function initials(name: string): string {
  const words = name.replace(/^(riad|dar|hotel|maison|villa|kasbah)\s+/i, "").split(/\s+/).filter(Boolean);
  return (words[0]?.[0] ?? name[0] ?? "R").toUpperCase();
}

export default async function PosterPage({ searchParams }: { searchParams: Promise<{ style?: string; size?: string }> }) {
  const session = await requireStaff();
  const [links, property, origin, params, { t }] = await Promise.all([listLinks(session), getPropertySummary(session), appOrigin(), searchParams, getT()]);
  const hasPhoto = !!property.coverImage;
  const style: Style = params.style === "plain" || !hasPhoto ? "plain" : "photo";
  const size: Size = params.size === "a5" ? "a5" : "a4";
  const url = `${origin}/c/${links.qr.token}`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "H", color: { dark: "#1f4334", light: "#ffffff" } });
  const href = (next: Partial<{ style: Style; size: Size }>) => `/app/share/poster?style=${next.style ?? style}&size=${next.size ?? size}`;

  return (
    <div className="poster-page">
      <style>{`@media print { @page { size: ${SIZES[size].page}; margin: 0; } }`}</style>
      <div className="poster-tools no-print">
        <Link href="/app/share" className="round self-center" aria-label={t("Back to share check-in")}><Icon name="back" /></Link>
        <div className="flex flex-col gap-1">
          <span className="text-[13px] muted">{t("Design")}</span>
          <div className="seg" role="group" aria-label={t("Design")}>
            {(Object.keys(STYLES) as Style[]).map((s) =>
              s === "photo" && !hasPhoto ? (
                <span key={s} className="seg-off" title={t("Add a cover photo in Properties to use this design")}>{t(STYLES[s].label)}</span>
              ) : (
                <Link key={s} href={href({ style: s })} aria-current={s === style ? "true" : undefined}>{t(STYLES[s].label)}</Link>
              ),
            )}
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[13px] muted">{t("Paper")}</span>
          <div className="seg" role="group" aria-label={t("Paper size")}>
            {(Object.keys(SIZES) as Size[]).map((s) => (
              <Link key={s} href={href({ size: s })} aria-current={s === size ? "true" : undefined}>{SIZES[s].label}</Link>
            ))}
          </div>
        </div>
        <div className="ms-auto flex flex-col items-end gap-1">
          <PrintButton />
          <span className="text-[12px] muted">{t(STYLES[style].note)}</span>
        </div>
      </div>
      {!hasPhoto && (
        <p className="no-print max-w-[640px] text-center text-[13px] muted">
          {t("Add a cover photo of your riad in property settings to unlock the photo design.")}{" "}
          <Link href={`/app/properties/${session.propertyId}`}>{t("Open property settings")}</Link>
        </p>
      )}

      <article dir="ltr" className={`poster poster-${style}`} aria-label={`Check-in poster for ${property.name}`}>
        {style === "photo" && (
          <div className="poster-photo">
            <img src={property.coverImage} alt="" />
          </div>
        )}

        <div className="poster-body">
          <p className="poster-eyebrow">{property.name}{property.city ? ` · ${property.city}` : ""}</p>
          <h1 className="poster-welcome">Welcome, check in from your phone</h1>
          <p className="poster-sub">Fill in your guest form in about 3 minutes, before you reach the desk.</p>

          <div className="poster-scan">
            <span className="poster-scan-label poster-scan-top">Scan me</span>
            <span className="poster-scan-label poster-scan-bottom">Scan me</span>
            <span className="poster-scan-label poster-scan-left">Scan me</span>
            <span className="poster-scan-label poster-scan-right">Scan me</span>
            <div className="poster-qr" role="img" aria-label={`QR code for ${url}`}>
              <div dangerouslySetInnerHTML={{ __html: svg }} />
              <span className="poster-qr-badge" aria-hidden="true">{initials(property.name)}</span>
            </div>
          </div>

          <p className="poster-camera"><Icon name="camera" className="ico-s" />Open your phone camera and point it at the code</p>

          <ul className="poster-langs">
            <li lang="fr">Bienvenue · enregistrez-vous depuis votre téléphone</li>
            <li lang="es">Bienvenido · haga el check-in desde su móvil</li>
            <li lang="ar" dir="rtl">مرحبًا بكم · سجّلوا وصولكم من هاتفكم</li>
          </ul>
        </div>

        <footer className="poster-band">
          <span className="poster-band-name">{property.name}</span>
          <span className="poster-band-by">No app needed · Passport photos are never stored · Powered by RiadPass</span>
        </footer>
      </article>
    </div>
  );
}
