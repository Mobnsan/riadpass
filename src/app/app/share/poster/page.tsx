import QRCode from "qrcode";
import { Logo } from "@/components/icons";
import { requireStaff } from "@/lib/auth";
import { getPropertySummary, listLinks } from "@/lib/staff";
import { appOrigin } from "@/lib/url";
import { PrintButton } from "./PrintButton";

export const metadata = { title: "QR poster" };

export default async function PosterPage() {
  const session = await requireStaff();
  const [links, property, origin] = await Promise.all([listLinks(session), getPropertySummary(session), appOrigin()]);
  const svg = await QRCode.toString(`${origin}/c/${links.qr.token}`, { type: "svg", margin: 1, errorCorrectionLevel: "M" });

  return (
    <div className="flex min-h-dvh flex-col items-center gap-5 px-4 py-8 print:p-0">
      <div className="no-print flex w-full max-w-[600px] items-center justify-between gap-3">
        <span className="text-[13px] muted">A4 poster for reception or room doors</span>
        <PrintButton />
      </div>
      <article className="flex w-full max-w-[600px] flex-col overflow-hidden rounded-[28px] bg-white print:max-w-none print:rounded-none" style={{ boxShadow: "0 24px 60px rgba(27,29,23,.12)" }}>
        <div className="relative h-[260px]">
          <img src={property.coverImage || "/photos/courtyard-pool.jpg"} alt="" className="h-full w-full object-cover" />
          <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(0,0,0,0) 40%, rgba(0,0,0,.6))" }} />
          <span className="absolute bottom-6 left-7 text-[30px] font-semibold tracking-[-0.03em] text-white">{property.name}</span>
        </div>
        <div className="flex flex-col items-center gap-4 px-8 py-9 text-center">
          <h1 className="text-[28px] font-semibold tracking-[-0.025em]">Check in from your phone</h1>
          <p className="text-[15px] muted">Enregistrez-vous depuis votre téléphone · Haga el check-in desde su móvil</p>
          <p className="text-[17px]" dir="rtl" lang="ar">سجّل وصولك من هاتفك</p>
          <div className="h-[260px] w-[260px]" role="img" aria-label="QR code" dangerouslySetInnerHTML={{ __html: svg }} />
          <p className="text-[13px] muted">Scan with your camera · no app needed · about 3 minutes</p>
          <Logo className="mt-2 text-[15px]" />
        </div>
      </article>
    </div>
  );
}
