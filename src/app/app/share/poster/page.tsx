import Link from "next/link";
import QRCode from "qrcode";
import { Icon } from "@/components/icons";
import { requireStaff } from "@/lib/auth";
import { getPropertySummary, listLinks } from "@/lib/staff";
import { appOrigin } from "@/lib/url";
import { PrintButton } from "./PrintButton";

export const metadata = { title: "QR poster" };

const THEMES = {
  green: { label: "Green and gold", note: "Best for reception. Uses more ink." },
  white: { label: "White", note: "Saves ink on office printers." },
} as const;
const SIZES = { a4: { label: "A4", page: "A4 portrait" }, a5: { label: "A5", page: "A5 portrait" } } as const;
type Theme = keyof typeof THEMES;
type Size = keyof typeof SIZES;

export default async function PosterPage({ searchParams }: { searchParams: Promise<{ theme?: string; size?: string }> }) {
  const session = await requireStaff();
  const [links, property, origin, params] = await Promise.all([listLinks(session), getPropertySummary(session), appOrigin(), searchParams]);
  const theme: Theme = params.theme === "white" ? "white" : "green";
  const size: Size = params.size === "a5" ? "a5" : "a4";
  const url = `${origin}/c/${links.qr.token}`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "Q", color: { dark: "#1c1d18", light: "#ffffff" } });
  const href = (next: Partial<{ theme: Theme; size: Size }>) => `/app/share/poster?theme=${next.theme ?? theme}&size=${next.size ?? size}`;

  return (
    <div className="poster-page">
      <style>{`@media print { @page { size: ${SIZES[size].page}; margin: 0; } }`}</style>
      <div className="poster-tools no-print">
        <Link href="/app/share" className="round" aria-label="Back to share check-in"><Icon name="back" /></Link>
        <div className="flex flex-col gap-1">
          <span className="text-[13px] muted">Colour</span>
          <div className="seg" role="group" aria-label="Colour">
            {(Object.keys(THEMES) as Theme[]).map((t) => (
              <Link key={t} href={href({ theme: t })} aria-current={t === theme ? "true" : undefined}>{THEMES[t].label}</Link>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[13px] muted">Paper</span>
          <div className="seg" role="group" aria-label="Paper size">
            {(Object.keys(SIZES) as Size[]).map((s) => (
              <Link key={s} href={href({ size: s })} aria-current={s === size ? "true" : undefined}>{SIZES[s].label}</Link>
            ))}
          </div>
        </div>
        <div className="ms-auto flex flex-col items-end gap-1">
          <PrintButton />
          <span className="text-[12px] muted">{THEMES[theme].note}</span>
        </div>
      </div>

      <article className={`poster poster-${theme} poster-${size}`} aria-label={`Check-in poster for ${property.name}`}>
        <div className="poster-frame">
          <header className="poster-head">
            <span className="poster-name">{property.name}</span>
            {property.city && <span className="poster-city">{property.city}</span>}
          </header>

          <div className="poster-title">
            <span className="poster-rule" aria-hidden="true" />
            <h1>Online check-in</h1>
            <span className="poster-rule" aria-hidden="true" />
          </div>

          <div className="poster-qr">
            <div role="img" aria-label={`QR code for ${url}`} dangerouslySetInnerHTML={{ __html: svg }} />
          </div>

          <p className="poster-lead">Scan with your phone camera to fill in your guest form before you reach the desk.</p>

          <ul className="poster-langs">
            <li lang="fr">Enregistrement en ligne · scannez avec votre appareil photo</li>
            <li lang="es">Check-in en línea · escanee con la cámara de su móvil</li>
            <li lang="ar" dir="rtl">التسجيل عبر الإنترنت · امسح الرمز بكاميرا هاتفك</li>
          </ul>

          <footer className="poster-foot">
            <span>No app needed · About 3 minutes · Passport photos are never stored</span>
            <span className="poster-by">Powered by RiadPass</span>
          </footer>
        </div>
      </article>
    </div>
  );
}
