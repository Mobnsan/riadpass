import Link from "next/link";
import { Icon } from "@/components/icons";
import { requireStaff } from "@/lib/auth";
import { countryName } from "@/lib/countries";
import { formatDay, isoDateInZone } from "@/lib/dates";
import { DICTIONARIES } from "@/lib/i18n";
import { logStdnExport, parseGuestIds, stdnEntries, type StdnEntry, stdnProperty, type StdnProperty, stdnSignatures } from "@/lib/staff";
import { getT } from "@/lib/staff-t";
import { PrintButton } from "../../share/poster/PrintButton";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("Police bulletins") };
}

const DOC_FR: Record<string, string> = { cnie: "CNIE", passport: "Passeport", residence_permit: "Carte de séjour", other: "Autre document" };
const DOC_AR: Record<string, string> = { cnie: "البطاقة الوطنية", passport: "جواز السفر", residence_permit: "بطاقة الإقامة", other: "وثيقة أخرى" };

function day(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

function Row({ fr, ar, value, wide }: { fr: string; ar: string; value: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`bl-cell${wide ? " bl-wide" : ""}`}>
      <div className="bl-label">
        <span>{fr}</span>
        <span lang="ar" dir="rtl" className="ar">{ar}</span>
      </div>
      <div className="bl-value">{value || "—"}</div>
    </div>
  );
}

function Section({ fr, ar, children }: { fr: string; ar: string; children: React.ReactNode }) {
  return (
    <section className="bl-section">
      <h2 className="bl-head">
        <span>{fr}</span>
        <span lang="ar" dir="rtl" className="ar">{ar}</span>
      </h2>
      <div className="bl-grid">{children}</div>
    </section>
  );
}

function Bulletin({ g, p, signature, index, total, printedOn }: { g: StdnEntry; p: StdnProperty; signature: string; index: number; total: number; printedOn: string }) {
  const fr = DICTIONARIES.fr;
  const ar = DICTIONARIES.ar;
  const isCnie = g.documentType === "cnie";
  return (
    <article className="bulletin" lang="fr" dir="ltr" data-testid="bulletin">
      <header className="bl-top">
        <div className="bl-prop">{p.name}</div>
        <div className="bl-title">
          <h1>BULLETIN INDIVIDUEL DE LOGEMENT</h1>
          <div lang="ar" dir="rtl" className="ar bl-title-ar">نموذج الإيواء الفردي</div>
          <div className="bl-sub">Fiche d’hébergement – Maroc · <span lang="ar" dir="rtl" className="ar">بطاقة الإيواء – المغرب</span></div>
        </div>
        <div className="bl-date">
          <div className="bl-label"><span>Soumis le</span><span lang="ar" dir="rtl" className="ar">تاريخ التقديم</span></div>
          <div className="bl-value">{day(isoDateInZone(new Date(g.swornAt)))}</div>
        </div>
      </header>

      <div className="bl-box">
        <div>
          <div className="font-semibold">{p.name}</div>
          <div className="bl-small">{[p.address, p.city].filter(Boolean).join(", ")}</div>
          {p.stdnNumber && <div className="bl-small">N° STDN : <span className="mono">{p.stdnNumber}</span></div>}
        </div>
        <div className="text-end">
          <div className="bl-small">Séjour / <span lang="ar" className="ar">الإقامة</span></div>
          <div className="font-semibold">{day(g.arrivalDate)} → {day(g.departureDate)}</div>
          <div className="bl-small">Chambre / <span lang="ar" className="ar">الغرفة</span> : {g.room || "—"}</div>
        </div>
      </div>

      <Section fr="Identité du voyageur" ar="هوية المسافر">
        <Row fr="Prénom" ar="الاسم الشخصي" value={g.firstNames} />
        <Row fr="Nom" ar="اسم العائلة" value={g.lastName} />
        <Row fr="Sexe" ar="الجنس" value={g.sex === "F" ? "Féminin · أنثى" : "Masculin · ذكر"} />
        <Row fr="Nationalité" ar="الجنسية" value={countryName(g.nationality, "fr")} />
        <Row fr="Date de naissance" ar="تاريخ الازدياد" value={day(g.dateOfBirth)} />
        <Row fr="Lieu de naissance" ar="مكان الازدياد" value={g.placeOfBirth} />
        <Row fr="N° CIN" ar="رقم البطاقة الوطنية" value={isCnie ? <span className="mono">{g.documentNumber}</span> : ""} />
        <Row
          fr={isCnie ? "N° Passeport" : `N° ${DOC_FR[g.documentType] ?? "Document"}`}
          ar={isCnie ? "رقم جواز السفر" : `رقم ${DOC_AR[g.documentType] ?? "الوثيقة"}`}
          value={isCnie ? "" : <span className="mono">{g.documentNumber}</span>}
        />
        <Row fr="Profession" ar="المهنة" value={g.occupation} />
        <Row fr="Pays de résidence" ar="بلد الإقامة" value={countryName(g.countryOfResidence, "fr")} />
        <Row fr="Adresse permanente" ar="العنوان الدائم" value={[g.address, g.city].filter(Boolean).join(", ")} wide />
      </Section>

      <Section fr="Informations de séjour" ar="معلومات الإقامة">
        <Row fr="Arrivée" ar="تاريخ الوصول" value={day(g.arrivalDate)} />
        <Row fr="Départ" ar="تاريخ المغادرة" value={day(g.departureDate)} />
        <Row fr="Chambre / Appartement" ar="رقم الغرفة" value={g.room} />
        <Row fr="Enfants mineurs accompagnants" ar="الأطفال القاصرون المرافقون" value={String(g.children)} />
        <Row
          fr="Motif du séjour"
          ar="سبب الإقامة"
          value={`${fr.purposes[g.purpose as keyof typeof fr.purposes] ?? g.purpose} · ${ar.purposes[g.purpose as keyof typeof ar.purposes] ?? ""}`}
        />
        <Row fr="Référence" ar="المرجع" value={<span className="mono">{g.reference}</span>} />
      </Section>

      <section className="bl-section">
        <h2 className="bl-head">
          <span>Signature du voyageur</span>
          <span lang="ar" dir="rtl" className="ar">توقيع المسافر</span>
        </h2>
        <div className="bl-sign">{signature ? <img src={signature} alt="Signature" /> : null}</div>
      </section>

      <footer className="bl-foot">
        <span>Bulletin {index} / {total}</span>
        <span>RiadPass · {printedOn}</span>
      </footer>
    </article>
  );
}

export default async function BulletinsPage({ searchParams }: { searchParams: Promise<{ ids?: string }> }) {
  const session = await requireStaff();
  const [sp, { t }] = await Promise.all([searchParams, getT()]);
  const ids = parseGuestIds(sp.ids);
  const [guests, property, signatures] = await Promise.all([stdnEntries(session, ids), stdnProperty(session), stdnSignatures(session, ids)]);
  if (guests.length) await logStdnExport(session, "bulletins", guests.map((g) => g.id));
  const printedOn = formatDay(new Date(), "fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });

  return (
    <>
      <header className="top no-print">
        <Link href="/app/stdn" className="round" aria-label={t("Back")}>
          <Icon name="back" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] muted">{guests.length === 1 ? t("1 guest") : t("{n} guests", { n: guests.length })}</div>
          <h1 className="h1">{t("Police bulletins")}</h1>
        </div>
        {guests.length > 0 && <PrintButton />}
      </header>
      <div className="content bulletins">
        {guests.length > 0 && (
          <p className="text-[13px] muted no-print">{t("To get a PDF, press Print and choose “Save as PDF”.")}</p>
        )}
        {guests.length === 0 ? (
          <div className="card text-center muted">{t("No confirmed or declared forms were selected.")}</div>
        ) : (
          guests.map((g, i) => <Bulletin key={g.id} g={g} p={property} signature={signatures[g.id] ?? ""} index={i + 1} total={guests.length} printedOn={printedOn} />)
        )}
      </div>
    </>
  );
}
