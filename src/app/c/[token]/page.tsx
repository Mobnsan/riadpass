import type { Metadata } from "next";
import { headers } from "next/headers";
import { Icon } from "@/components/icons";
import { resolveLink } from "@/lib/checkin";
import { formatDateTime } from "@/lib/dates";
import { LANGUAGES, type Language } from "@/lib/domain";
import { type Dict, dictFor } from "@/lib/i18n";
import { type FlatStrings, flattenGuestDict, inflateGuestDict, isWorldLanguage } from "@/lib/machine-dict";
import { cachedTranslation } from "@/lib/translate";
import { CheckinFlow } from "./flow/CheckinFlow";

export const dynamic = "force-dynamic";

const EARLY_TAPS = `(function(){var t=window.__rpTaps=[];function f(e){var b=e.target&&e.target.closest&&e.target.closest("button");if(b&&!b.disabled)t.push(b)}document.addEventListener("click",f,true);window.__rpTapsStop=function(){document.removeEventListener("click",f,true)}})()`;

export const metadata: Metadata = { title: "Online check-in", robots: { index: false, follow: false } };

type Chosen = { lang: string; strings: FlatStrings | null };

async function preferredLanguage(param: string | undefined, allowed: Language[]): Promise<Chosen> {
  if (param && (LANGUAGES as readonly string[]).includes(param)) return { lang: param, strings: null };
  if (param && isWorldLanguage(param)) {
    const strings = await cachedTranslation("guest", param, flattenGuestDict());
    if (strings) return { lang: param, strings };
  }
  const accept = (await headers()).get("accept-language") ?? "";
  const codes = accept.split(",").map((part) => part.split(";")[0].trim().toLowerCase().split("-")[0]).filter(Boolean);
  for (const code of codes) if (allowed.includes(code as Language)) return { lang: code, strings: null };
  for (const code of codes) {
    if ((LANGUAGES as readonly string[]).includes(code)) return { lang: code, strings: null };
    if (isWorldLanguage(code)) {
      const strings = await cachedTranslation("guest", code, flattenGuestDict());
      if (strings) return { lang: code, strings };
    }
  }
  return { lang: allowed.includes("fr") ? "fr" : allowed[0] ?? "en", strings: null };
}

export default async function CheckinPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ lang?: string }> }) {
  const { token } = await params;
  const { lang } = await searchParams;
  const state = await resolveLink(token, { markOpened: true });
  const allowed = state.kind === "not_found" ? [...LANGUAGES] : state.property.languages;
  const chosen = await preferredLanguage(lang, allowed);
  const language = chosen.lang;

  if (state.kind === "ok") {
    const p = state.property;
    return (
      <>
        <script dangerouslySetInnerHTML={{ __html: EARLY_TAPS }} />
        <CheckinFlow
        token={token}
        initialLang={language}
        initialStrings={chosen.strings}
        property={{ name: p.name, city: p.city, address: p.address, phone: p.phone, coverImage: p.coverImage, photos: p.photos, languages: p.languages, info: p.info }}
        />
      </>
    );
  }

  const t: Dict = chosen.strings ? inflateGuestDict(language, chosen.strings) : dictFor(language as Language);
  const property = state.kind === "not_found" ? null : state.property;
  const cover = state.kind === "used" ? "/photos/terrace-night.jpg" : property?.coverImage || "/photos/courtyard-pool.jpg";
  const title =
    state.kind === "expired"
      ? t.errors.expiredTitle
      : state.kind === "used"
        ? t.errors.usedTitle
        : state.kind === "revoked"
          ? t.errors.revokedTitle
          : state.kind === "paused"
            ? t.errors.pausedTitle
            : t.errors.notFoundTitle;
  const body =
    state.kind === "expired"
      ? t.errors.expiredBody
      : state.kind === "used"
        ? t.errors.usedBody
        : state.kind === "revoked"
          ? t.errors.revokedBody
          : state.kind === "paused"
            ? t.errors.pausedBody
            : t.errors.notFoundBody;

  return (
    <div className="guest-shell">
      <main className="guest-phone" dir={t.dir} lang={language}>
        <div className="cover" style={{ height: 300 }}>
          <img src={cover} alt="" style={state.kind === "expired" || state.kind === "revoked" || state.kind === "paused" ? { filter: "grayscale(.35)" } : undefined} />
          <div className="shade" />
          {property && <div className="on-photo" style={{ top: "calc(22px + env(safe-area-inset-top, 0px))" }}><span className="photo-pill">{property.name}</span></div>}
        </div>
        <div className="sheet">
          <div className="g-body gap-4 pt-7">
            {state.kind === "expired" && (
              <span className="pill s-mute self-start"><Icon name="clock" className="ico-s" />{formatDateTime(state.expiredAt, t.locale)}</span>
            )}
            {state.kind === "used" && (
              <span className="pill s-confirmed self-start"><Icon name="check" className="ico-s" />{t.errors.sentAt(formatDateTime(state.usedAt, t.locale))}</span>
            )}
            <h1 className="title">{title}</h1>
            <p className="text-[13px] muted">{body}</p>
            {state.kind === "used" && state.reference && (
              <div className="card-tight flex items-center justify-between gap-3">
                <div><div className="text-xs muted">{t.errors.code}</div><div className="mono text-[22px] tracking-[.06em]">{state.reference}</div></div>
              </div>
            )}
            {state.kind === "used" && <div className="note n-info"><Icon name="edit" /><span>{t.errors.usedFix}</span></div>}
            {property?.phone && (
              <div className="card-tight flex items-center gap-3">
                <span className="av"><Icon name="phone" /></span>
                <div className="min-w-0 flex-1"><div className="text-xs muted">{t.errors.reception}</div><div className="mono font-medium" dir="ltr">{property.phone}</div></div>
                <a className="btn btn-sm btn-soft" href={`tel:${property.phone.replace(/\s+/g, "")}`}><Icon name="phone" className="ico-s" /></a>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
