"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { countryOptions } from "@/lib/countries";
import { addDays, formatDate, nightsBetween, todayIso } from "@/lib/dates";
import {
  DOCUMENT_TYPES,
  type DocumentType,
  isAdultOn,
  isRealDate,
  MAX_STAY_NIGHTS,
  nightsBetweenIso,
  type Language,
  OCCUPATIONS,
  ORGANISATIONS,
  PURPOSES,
  SCANNABLE_FIELDS,
  submissionSchema,
} from "@/lib/domain";
import { WorldLanguageDialog } from "@/components/language-picker";
import { type Dict, dictFor, DICTIONARIES } from "@/lib/i18n";
import { type FlatStrings, inflateGuestDict, languageDir, languageInfo } from "@/lib/machine-dict";
import type { MrzResult } from "@/lib/mrz";
import { useLiveCamera } from "./LiveCamera";
import { scanDocument, warmUpScanner } from "./scan";
import { SignaturePad } from "./SignaturePad";

type GuestInfo = {
  kind: string;
  description: string;
  rooms: number | null;
  checkInFrom: string;
  checkOutUntil: string;
  email: string;
  website: string;
  whatsapp: string;
  wifiName: string;
  wifiPassword: string;
  houseRules: string;
  amenities: string[];
};

type Property = { name: string; city: string; address: string; phone: string; coverImage: string; photos: string[]; languages: Language[]; info?: GuestInfo };

function AboutCard({ t, info }: { t: Dict; info: GuestInfo }) {
  const amenities = info.amenities.filter((a): a is keyof Dict["amenities"] => a in t.amenities);
  if (!info.description && !amenities.length) return null;
  const kind = (t.kinds as Record<string, string>)[info.kind] ?? t.kinds.other;
  return (
    <section className="card flex flex-col gap-3" data-testid="guest-about">
      <div>
        <h2 className="font-semibold">{t.about.title}</h2>
        <div className="text-xs muted">{[kind, info.rooms ? t.about.rooms(info.rooms) : ""].filter(Boolean).join(" · ")}</div>
      </div>
      {info.description && <p className="whitespace-pre-line text-[13.5px] leading-relaxed">{info.description}</p>}
      {amenities.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label={t.about.offers}>
          {amenities.map((a) => <span key={a} className="pill s-mute">{t.amenities[a]}</span>)}
        </div>
      )}
    </section>
  );
}

function ArrivalCard({ t, info, phone }: { t: Dict; info: GuestInfo; phone: string }) {
  const wa = info.whatsapp.replace(/[^0-9]/g, "");
  const times = info.checkInFrom || info.checkOutUntil;
  const wifi = info.wifiName || info.wifiPassword;
  const contact = wa || info.email || info.website || phone;
  if (!times && !wifi && !info.houseRules && !contact) return null;
  return (
    <section className="card flex flex-col gap-3.5" data-testid="guest-arrival">
      <h2 className="font-semibold">{t.about.arrival}</h2>
      {times && (
        <div className="grid grid-cols-2 gap-2 text-[13px]">
          {info.checkInFrom && <div><div className="text-xs muted">{t.about.checkIn}</div><div className="font-medium" dir="ltr">{info.checkInFrom}</div></div>}
          {info.checkOutUntil && <div><div className="text-xs muted">{t.about.checkOut}</div><div className="font-medium" dir="ltr">{info.checkOutUntil}</div></div>}
        </div>
      )}
      {wifi && (
        <div className="grid grid-cols-2 gap-2 border-t border-[var(--line-2)] pt-3 text-[13px]">
          {info.wifiName && <div><div className="text-xs muted">{t.about.wifi} · {t.about.network}</div><div className="mono font-medium break-all" dir="ltr">{info.wifiName}</div></div>}
          {info.wifiPassword && <div><div className="text-xs muted">{t.about.password}</div><div className="mono font-medium break-all" dir="ltr">{info.wifiPassword}</div></div>}
        </div>
      )}
      {info.houseRules && (
        <div className="border-t border-[var(--line-2)] pt-3">
          <div className="text-xs muted">{t.about.rules}</div>
          <p className="whitespace-pre-line text-[13px]">{info.houseRules}</p>
        </div>
      )}
      {contact && (
        <div className="flex flex-wrap gap-2 border-t border-[var(--line-2)] pt-3" aria-label={t.about.contact}>
          {wa && <a className="btn btn-sm btn-soft" href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer"><Icon name="phone" className="ico-s" />{t.about.whatsapp}</a>}
          {phone && <a className="btn btn-sm" href={`tel:${phone.replace(/\s+/g, "")}`}><Icon name="phone" className="ico-s" /><span dir="ltr">{phone}</span></a>}
          {info.email && <a className="btn btn-sm" href={`mailto:${info.email}`}><Icon name="mail" className="ico-s" />{t.about.email}</a>}
          {info.website && <a className="btn btn-sm" href={info.website} target="_blank" rel="noopener noreferrer"><Icon name="link" className="ico-s" />{t.about.website}</a>}
        </div>
      )}
    </section>
  );
}

type Adult = {
  lastName: string;
  firstNames: string;
  sex: "" | "F" | "M";
  dateOfBirth: string;
  placeOfBirth: string;
  nationality: string;
  countryOfResidence: string;
  address: string;
  city: string;
  documentType: DocumentType | "";
  documentNumber: string;
  occupation: (typeof OCCUPATIONS)[number] | "";
  scannedFields: string[];
  signaturePng: string;
  filled: boolean;
};

type Step = "language" | "welcome" | "stay" | "scan" | "scanRead" | "scanFailed" | "review" | "questions" | "companions" | "sign";

type Draft = {
  lang: string;
  step: Step;
  current: number;
  arrivalDate: string;
  departureDate: string;
  childrenUnder18: number;
  purpose: (typeof PURPOSES)[number] | "";
  organisation: (typeof ORGANISATIONS)[number] | "";
  adults: Adult[];
  sworn: boolean[];
  lastScanCount: number;
};

type Done = { reference: string; arrivalDate: string; departureDate: string; adults: number; children: number };

const emptyAdult = (): Adult => ({
  lastName: "",
  firstNames: "",
  sex: "",
  dateOfBirth: "",
  placeOfBirth: "",
  nationality: "",
  countryOfResidence: "",
  address: "",
  city: "",
  documentType: "",
  documentNumber: "",
  occupation: "",
  scannedFields: [],
  signaturePng: "",
  filled: false,
});

const STEP_NUMBER: Partial<Record<Step, number>> = { stay: 1, scan: 2, scanRead: 2, scanFailed: 2, review: 3, questions: 4, companions: 5, sign: 6 };

function initialDraft(lang: string): Draft {
  const today = todayIso();
  return {
    lang,
    step: "language",
    current: 0,
    arrivalDate: today,
    departureDate: addDays(today, 2),
    childrenUnder18: 0,
    purpose: "",
    organisation: "",
    adults: [emptyAdult(), emptyAdult()].slice(0, 1),
    sworn: [false],
    lastScanCount: 0,
  };
}

function loadJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function saveJson(key: string, value: unknown) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

function replayTaps(taps: HTMLButtonElement[]) {
  const [first, ...rest] = taps.slice(-3);
  if (!first?.isConnected) return;
  first.click();
  if (rest.length) requestAnimationFrame(() => replayTaps(rest));
}

function isBuiltin(code: string): code is Language {
  return code in DICTIONARIES;
}

function cachedStrings(code: string): FlatStrings | null {
  const saved = loadJson<{ strings: FlatStrings; at: number }>(`rp-i18n-guest-${code}`);
  return saved && saved.at > Date.now() - 7 * 24 * 3600 * 1000 && saved.strings && typeof saved.strings === "object" ? saved.strings : null;
}

async function fetchStrings(code: string): Promise<FlatStrings | null> {
  const local = cachedStrings(code);
  if (local) return local;
  try {
    const res = await fetch(`/api/i18n/guest/${code}`, { signal: AbortSignal.timeout(75000) });
    if (!res.ok) return null;
    const body = (await res.json()) as { strings?: FlatStrings };
    if (!body.strings) return null;
    saveJson(`rp-i18n-guest-${code}`, { strings: body.strings, at: Date.now() });
    return body.strings;
  } catch {
    return null;
  }
}

export function CheckinFlow({ token, property, initialLang, initialStrings }: { token: string; property: Property; initialLang: string; initialStrings?: FlatStrings | null }) {
  const draftKey = `rp-draft-${token}`;
  const doneKey = `rp-done-${token}`;
  const [draft, setDraft] = useState<Draft>(() => initialDraft(initialLang));
  const [machine, setMachine] = useState<Record<string, FlatStrings>>(() => (initialStrings ? { [initialLang]: initialStrings } : {}));
  const [langBusy, setLangBusy] = useState<string | null>(null);
  const [langError, setLangError] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [scanStage, setScanStage] = useState<"idle" | "loading" | "reading">("idle");
  const [sending, setSending] = useState(false);
  const [offline, setOffline] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const camera = useLiveCamera(hydrated && !done && draft.step === "scan" && scanStage === "idle");
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const savedDone = loadJson<Done>(doneKey);
    const saved = loadJson<Draft>(draftKey);
    const early = window as unknown as { __rpTaps?: HTMLButtonElement[]; __rpTapsStop?: () => void };
    const taps = early.__rpTaps ?? [];
    early.__rpTapsStop?.();
    delete early.__rpTaps;
    if (savedDone) setDone(savedDone);
    else if (saved && Array.isArray(saved.adults) && saved.adults.length) setDraft(saved);
    else replayTaps(taps);
    setHydrated(true);
  }, [draftKey, doneKey]);

  useEffect(() => {
    if (hydrated && !done) saveJson(draftKey, draft);
  }, [draft, hydrated, done, draftKey]);

  useEffect(() => {
    setErrors((prev) => {
      const keys = Object.keys(prev);
      if (!keys.length) return prev;
      const current = draft.adults[draft.current];
      const next: Record<string, string> = {};
      for (const key of keys) {
        const value =
          key === "signature"
            ? current?.signaturePng
            : key === "sworn"
              ? draft.sworn[draft.current]
              : key in (current ?? {})
                ? (current as Record<string, unknown>)[key]
                : (draft as Record<string, unknown>)[key];
        const stillInvalid = key === "departureDate" ? draft.departureDate < draft.arrivalDate : key === "dateOfBirth" && value ? !isAdultOn(String(value), draft.arrivalDate) : !value;
        if (stillInvalid) next[key] = prev[key];
      }
      return Object.keys(next).length === keys.length ? prev : next;
    });
  }, [draft]);

  const lang = draft.lang;
  const machineStrings = machine[lang];
  const t: Dict = useMemo(() => (isBuiltin(lang) ? dictFor(lang) : machineStrings ? inflateGuestDict(lang, machineStrings) : dictFor("en")), [lang, machineStrings]);

  const pickLanguage = useCallback(
    async (code: string) => {
      setLangError(false);
      if (isBuiltin(code) || machine[code]) {
        setDraft((d) => ({ ...d, lang: code }));
        return true;
      }
      setLangBusy(code);
      const strings = await fetchStrings(code);
      setLangBusy(null);
      if (!strings) {
        setLangError(true);
        return false;
      }
      setMachine((m) => ({ ...m, [code]: strings }));
      setDraft((d) => ({ ...d, lang: code }));
      return true;
    },
    [machine],
  );

  useEffect(() => {
    if (!hydrated || isBuiltin(lang) || machine[lang] || langBusy) return;
    let alive = true;
    fetchStrings(lang).then((strings) => {
      if (!alive) return;
      if (strings) setMachine((m) => ({ ...m, [lang]: strings }));
      else setDraft((d) => ({ ...d, lang: isBuiltin(initialLang) ? initialLang : "fr" }));
    });
    return () => {
      alive = false;
    };
  }, [hydrated, lang, machine, langBusy, initialLang]);
  const adult = draft.adults[draft.current] ?? emptyAdult();
  const countries = useMemo(() => countryOptions(t.locale), [t.locale]);
  const languages = property.languages.length ? property.languages : (Object.keys(DICTIONARIES) as Language[]);

  const go = useCallback((step: Step, patch: Partial<Draft> = {}) => {
    setErrors({});
    setDraft((d) => ({ ...d, ...patch, step }));
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ block: "start" }));
  }, []);

  const setAdult = (patch: Partial<Adult>) =>
    setDraft((d) => ({ ...d, adults: d.adults.map((a, i) => (i === d.current ? { ...a, ...patch } : a)) }));

  const editField = (field: keyof Adult, value: string) => {
    setAdult({ [field]: value, scannedFields: adult.scannedFields.filter((f) => f !== field) } as Partial<Adult>);
  };

  const setAdultsCount = (n: number) =>
    setDraft((d) => {
      const adults = d.adults.slice(0, n);
      while (adults.length < n) adults.push(emptyAdult());
      return { ...d, adults, sworn: adults.map((_, i) => d.sworn[i] ?? false) };
    });

  async function readImage(image: Blob) {
    try {
      const result = await scanDocument(image, setScanStage);
      setScanStage("idle");
      if (!result) return go("scanFailed");
      applyScan(result);
    } catch {
      setScanStage("idle");
      go("scanFailed");
    }
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) void readImage(file);
  }

  async function onCapture() {
    warmUpScanner();
    const image = await camera.capture();
    if (image) await readImage(image);
  }

  function applyScan(r: MrzResult) {
    const patch: Partial<Adult> = {};
    const scanned: string[] = [];
    for (const field of SCANNABLE_FIELDS) {
      const value = r[field];
      if (value) {
        (patch as Record<string, string>)[field] = value;
        scanned.push(field);
      }
    }
    if (r.nationality && !adult.countryOfResidence) patch.countryOfResidence = r.nationality;
    setAdult({ ...patch, scannedFields: scanned });
    go("scanRead", { lastScanCount: scanned.length });
  }

  function showErrors(e: Record<string, string>) {
    setErrors(e);
    if (!Object.keys(e).length) return;
    requestAnimationFrame(() => topRef.current?.querySelector(".err-msg")?.scrollIntoView({ block: "center", behavior: "smooth" }));
  }

  function validateStay(): boolean {
    const e: Record<string, string> = {};
    if (!draft.arrivalDate) e.arrivalDate = t.common.required;
    else if (!isRealDate(draft.arrivalDate) || draft.arrivalDate < addDays(todayIso(), -3) || draft.arrivalDate > addDays(todayIso(), 366)) e.arrivalDate = t.stay.arrivalError;
    if (!draft.departureDate || !isRealDate(draft.departureDate) || draft.departureDate < draft.arrivalDate) e.departureDate = t.stay.departureError;
    else if (draft.arrivalDate && nightsBetweenIso(draft.arrivalDate, draft.departureDate) > MAX_STAY_NIGHTS) e.departureDate = t.stay.stayTooLong;
    showErrors(e);
    return Object.keys(e).length === 0;
  }

  function validateReview(): boolean {
    const e: Record<string, string> = {};
    const req = ["lastName", "firstNames", "sex", "dateOfBirth", "placeOfBirth", "nationality", "documentType", "documentNumber"] as const;
    for (const f of req) if (!String(adult[f]).trim()) e[f] = t.common.required;
    if (adult.documentNumber && !/^[A-Za-z0-9-]{4,20}$/.test(adult.documentNumber.trim())) e.documentNumber = t.errors.invalid;
    if (adult.dateOfBirth && !e.dateOfBirth && (!isRealDate(adult.dateOfBirth) || adult.dateOfBirth < "1900-01-01" || adult.dateOfBirth > todayIso())) e.dateOfBirth = t.errors.invalid;
    if (adult.dateOfBirth && !e.dateOfBirth && !isAdultOn(adult.dateOfBirth, draft.arrivalDate)) e.dateOfBirth = t.review.underage;
    for (const f of ["lastName", "firstNames", "placeOfBirth"] as const) if (!e[f] && !/\p{L}/u.test(adult[f])) e[f] = t.errors.invalid;
    showErrors(e);
    return Object.keys(e).length === 0;
  }

  function validateQuestions(): boolean {
    const e: Record<string, string> = {};
    for (const f of ["countryOfResidence", "address", "city", "occupation"] as const) if (!String(adult[f]).trim()) e[f] = t.common.required;
    if (draft.current === 0) {
      if (!draft.purpose) e.purpose = t.common.required;
      if (!draft.organisation) e.organisation = t.common.required;
    }
    showErrors(e);
    return Object.keys(e).length === 0;
  }

  function startAdult(index: number) {
    const primary = draft.adults[0];
    setDraft((d) => ({
      ...d,
      current: index,
      adults: d.adults.map((a, i) =>
        i === index && index > 0 && !a.address
          ? { ...a, countryOfResidence: primary.countryOfResidence, address: primary.address, city: primary.city }
          : a,
      ),
    }));
    go("scan");
  }

  function finishQuestions() {
    if (!validateQuestions()) return;
    setAdult({ filled: true });
    go("companions");
  }

  const signer = draft.adults.findIndex((a, i) => !a.signaturePng || !draft.sworn[i]);
  const signIndex = draft.step === "sign" ? Math.max(0, draft.current) : 0;

  async function submit() {
    const payload = {
      language: draft.lang,
      arrivalDate: draft.arrivalDate,
      departureDate: draft.departureDate,
      childrenUnder18: draft.childrenUnder18,
      purpose: draft.purpose,
      organisation: draft.organisation,
      sworn: draft.sworn.every(Boolean) ? true : false,
      adults: draft.adults.map((a) => ({
        lastName: a.lastName,
        firstNames: a.firstNames,
        sex: a.sex,
        dateOfBirth: a.dateOfBirth,
        placeOfBirth: a.placeOfBirth,
        nationality: a.nationality,
        countryOfResidence: a.countryOfResidence,
        address: a.address,
        city: a.city,
        documentType: a.documentType,
        documentNumber: a.documentNumber.trim(),
        occupation: a.occupation,
        scannedFields: a.scannedFields,
        signaturePng: a.signaturePng,
      })),
    };
    const parsed = submissionSchema.safeParse(payload);
    if (!parsed.success) {
      setSubmitError(t.errors.invalid);
      return;
    }
    setSending(true);
    setSubmitError("");
    try {
      if (!navigator.onLine) throw new TypeError("offline");
      const res = await fetch(`/api/checkin/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const body = (await res.json().catch(() => ({}))) as { reference?: string; error?: string };
      if (res.ok && body.reference) {
        const result: Done = {
          reference: body.reference,
          arrivalDate: draft.arrivalDate,
          departureDate: draft.departureDate,
          adults: draft.adults.length,
          children: draft.childrenUnder18,
        };
        saveJson(doneKey, result);
        saveJson(draftKey, null);
        setOffline(false);
        setDone(result);
        return;
      }
      if (body.error === "used" || body.error === "expired" || body.error === "revoked" || body.error === "paused" || body.error === "not_found") {
        saveJson(draftKey, null);
        window.location.reload();
        return;
      }
      setSubmitError(body.error === "rate_limited" ? t.errors.rateLimited : body.error === "invalid" ? t.errors.invalid : t.errors.generic);
    } catch (err) {
      if (err instanceof TypeError) setOffline(true);
      else setSubmitError(t.errors.generic);
    } finally {
      setSending(false);
    }
  }

  const submitRef = useRef(submit);
  submitRef.current = submit;
  useEffect(() => {
    if (!offline) return;
    const retry = () => void submitRef.current();
    window.addEventListener("online", retry);
    const timer = window.setInterval(() => navigator.onLine && retry(), 15000);
    return () => {
      window.removeEventListener("online", retry);
      window.clearInterval(timer);
    };
  }, [offline]);

  function signNext() {
    const e: Record<string, string> = {};
    if (!draft.adults[signIndex].signaturePng) e.signature = t.sign.needSignature;
    if (!draft.sworn[signIndex]) e.sworn = t.sign.needSworn;
    showErrors(e);
    if (Object.keys(e).length) return;
    const next = draft.adults.findIndex((a, i) => i > signIndex && (!a.signaturePng || !draft.sworn[i]));
    if (next > 0) {
      setDraft((d) => ({ ...d, current: next }));
      return;
    }
    void submit();
  }

  const fullName = (a: Adult, i: number) => (a.firstNames || a.lastName ? `${a.firstNames} ${a.lastName}`.trim() : t.companions.adult(i + 1));
  const stepNo = STEP_NUMBER[draft.step];
  const cover = property.coverImage || "/photos/courtyard-pool.jpg";
  const err = (k: string) => errors[k] && <span className="err-msg" role="alert">{errors[k]}</span>;

  const head = (onBack: () => void, dark = false) => (
    <>
      <div className="g-head" style={dark ? { color: "#fff" } : undefined}>
        <button type="button" className={`round ${dark ? "glass" : ""}`} onClick={onBack} aria-label={t.common.back}>
          <Icon name="back" className="flip-rtl" />
        </button>
        {stepNo && <span className="text-[13px] font-medium">{t.common.step(stepNo, 6)}</span>}
        <button type="button" className={`round ${dark ? "glass" : ""} text-xs font-semibold`} onClick={() => go("language")} aria-label={t.language.choose}>
          {lang.toUpperCase()}
        </button>
      </div>
      {stepNo && (
        <div className="g-pad pt-2">
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={6} aria-valuenow={stepNo}>
            <i style={{ width: `${(stepNo / 6) * 100}%` }} />
          </div>
        </div>
      )}
    </>
  );

  let screen: React.ReactNode;

  if (done) {
    const nights = nightsBetween(done.arrivalDate, done.departureDate);
    screen = (
      <>
        <div className="cover" style={{ height: 300 }}>
          <img src={cover} alt="" />
          <div className="shade" />
          <div className="on-photo flex flex-col gap-2" style={{ bottom: 58 }}>
            <span className="flex h-[52px] w-[52px] items-center justify-center rounded-full bg-white text-[var(--green)]">
              <Icon name="check" className="ico-l" />
            </span>
            <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.025em]">{t.confirm.title}</h1>
          </div>
        </div>
        <div className="sheet">
          <div className="g-body pt-6">
            <div className="card flex flex-col gap-3 p-0 overflow-hidden">
              <div className="px-5 pt-5">
                <span className="text-xs muted">{t.confirm.show}</span>
                <div className="mono text-[32px] font-medium tracking-[.06em]" data-testid="reference">{done.reference}</div>
              </div>
              <div className="mx-5 border-t-[1.5px] border-dashed border-[var(--line)]" />
              <div className="grid grid-cols-3 gap-2 px-5 pb-5 text-[13px]">
                <div><div className="text-xs muted">{t.confirm.arrival}</div><div className="font-medium">{formatDate(done.arrivalDate, t.locale, { weekday: "short", day: "numeric", month: "short" })}</div></div>
                <div><div className="text-xs muted">{t.confirm.nights}</div><div className="font-medium">{nights}</div></div>
                <div><div className="text-xs muted">{t.confirm.guests}</div><div className="font-medium">{t.confirm.guestsValue(done.adults, done.children)}</div></div>
              </div>
            </div>
            <div className="note n-info"><Icon name="info" /><span>{t.confirm.bring}</span></div>
            {property.info && <ArrivalCard t={t} info={property.info} phone={property.phone} />}
            <p className="mt-auto text-center text-xs muted">{t.confirm.noPhoto}</p>
          </div>
        </div>
      </>
    );
  } else if (draft.step === "language") {
    screen = (
      <>
        <div className="cover" style={{ height: "min(46dvh, 460px)", minHeight: 240 }}>
          {property.photos.length > 1 ? (
            <div className="gallery" data-testid="guest-gallery">
              {property.photos.map((src, i) => <img key={src} src={src} alt="" loading={i === 0 ? "eager" : "lazy"} />)}
            </div>
          ) : (
            <img src={cover} alt="" />
          )}
          <div className="shade" />
          {property.photos.length > 1 && (
            <div className="gallery-dots" aria-hidden="true">{property.photos.map((src) => <span key={src} />)}</div>
          )}
          <div className="on-photo flex justify-between" style={{ top: "calc(20px + env(safe-area-inset-top, 0px))" }}>
            <span className="photo-pill"><Icon name="pin" className="ico-s" />{property.city}</span>
            <span className="photo-pill">{t.language.onlineCheckin}</span>
          </div>
          <div className="on-photo flex flex-col" style={{ bottom: 56 }}>
            <span className="text-xs uppercase tracking-[.06em] opacity-85">{t.language.welcomeTo}</span>
            <span className="text-[30px] font-semibold leading-tight tracking-[-0.03em]">{property.name}</span>
          </div>
        </div>
        <div className="sheet">
          <div className="g-body pt-6">
            <div>
              <h1 className="h2 text-[18px]">{t.language.choose}</h1>
              <p className="text-[13px] muted">
                {languages.filter((l) => l !== lang).map((l, i) => (
                  <span key={l}>{i > 0 && " · "}<bdi lang={l}>{DICTIONARIES[l].language.choose}</bdi></span>
                ))}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label={t.language.choose}>
              {[...languages, ...(isBuiltin(lang) ? [] : [lang])].map((l) => (
                <button
                  key={l}
                  type="button"
                  role="radio"
                  aria-checked={l === lang}
                  className={`choice ${languageDir(l) === "rtl" ? "ar" : ""}`}
                  dir={languageDir(l)}
                  lang={l}
                  onClick={() => pickLanguage(l)}
                >
                  <span>{isBuiltin(l) ? DICTIONARIES[l].languageName : languageInfo(l).native}</span>
                  <span className="radio-dot" />
                </button>
              ))}
            </div>
            <div className="flex flex-col items-start gap-2">
              <WorldLanguageDialog
                labels={{ more: t.language.more, title: t.language.allTitle, search: t.language.search, none: t.language.none, close: t.language.close }}
                current={lang}
                busy={langBusy}
                buttonClassName="btn btn-soft"
                onPick={async (code) => {
                  const ok = await pickLanguage(code);
                  if (ok) document.querySelector<HTMLDialogElement>("dialog.lang-dialog[open]")?.close();
                }}
              />
              {langBusy && <span className="text-[13px] muted" role="status">{t.language.translating} {languageInfo(langBusy).native}</span>}
              {langError && <span className="err-msg" role="alert">{t.language.unavailable}</span>}
              {!isBuiltin(lang) && <span className="text-xs muted">{t.language.machine}</span>}
            </div>
          </div>
          <div className="g-foot">
            <button type="button" className="btn btn-p btn-lg btn-block" onClick={() => go("welcome")}>
              {t.common.continue}
              <Icon name="forward" className="flip-rtl" />
            </button>
            <span className="text-center text-xs muted">{t.language.noApp}</span>
          </div>
        </div>
      </>
    );
  } else if (draft.step === "welcome") {
    screen = (
      <>
        <div className="cover" style={{ height: 250 }}>
          <img src={property.photos[1] ?? property.photos[0] ?? "/photos/terrace-lounge.jpg"} alt="" />
          <div className="shade" />
        </div>
        <div className="absolute inset-x-0 top-0">{head(() => go("language"), true)}</div>
        <div className="sheet">
          <div className="g-body pt-6">
            <div className="flex flex-col gap-1.5">
              <h1 className="title">{t.welcome.title}</h1>
              <p className="text-[13px] muted">{t.welcome.intro}</p>
            </div>
            <div className="card flex flex-col gap-3.5">
              {[
                { icon: "forms" as const, tone: "", title: t.welcome.formTitle, body: t.welcome.formBody },
                { icon: "camera" as const, tone: "a1", title: t.welcome.photoTitle, body: t.welcome.photoBody },
                { icon: "clock" as const, tone: "a2", title: t.welcome.keptTitle, body: t.welcome.keptBody(property.name) },
              ].map((p) => (
                <div key={p.title} className="flex items-start gap-3.5">
                  <span className={`av ${p.tone}`} style={{ width: 38, height: 38 }}><Icon name={p.icon} /></span>
                  <div><div className="font-medium">{p.title}</div><div className="text-xs muted">{p.body}</div></div>
                </div>
              ))}
            </div>
            {property.info && <AboutCard t={t} info={property.info} />}
            <a className="text-[13px] font-medium" href="/privacy" target="_blank" rel="noreferrer">Law 09-08 · CNDP</a>
          </div>
          <div className="g-foot">
            <button type="button" className="btn btn-p btn-lg btn-block" onClick={() => go("stay")}>{t.welcome.start}</button>
          </div>
        </div>
      </>
    );
  } else if (draft.step === "stay") {
    const nights = draft.departureDate >= draft.arrivalDate ? nightsBetween(draft.arrivalDate, draft.departureDate) : 0;
    screen = (
      <>
        {head(() => go("welcome"))}
        <div className="g-body pt-5">
          <h1 className="title">{t.stay.title}</h1>
          <div className="card-tight flex items-center gap-3">
            <img className="thumb" src={cover} alt="" />
            <div className="min-w-0"><div className="font-medium">{property.name}</div><div className="text-xs muted">{[property.address, property.city].filter(Boolean).join(" · ")}</div></div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="field"><label className="field">
              <span className="label">{t.stay.arrival}</span>
              <input type="date" className={`input ${errors.arrivalDate ? "err" : ""}`} value={draft.arrivalDate} min={addDays(todayIso(), -3)}
                onChange={(e) => setDraft((d) => ({ ...d, arrivalDate: e.target.value, departureDate: d.departureDate < e.target.value ? addDays(e.target.value, 1) : d.departureDate }))} />
              </label>{err("arrivalDate")}
            </div>
            <div className="field"><label className="field">
              <span className="label">{t.stay.departure}</span>
              <input type="date" className={`input ${errors.departureDate ? "err" : ""}`} value={draft.departureDate} min={draft.arrivalDate}
                onChange={(e) => setDraft((d) => ({ ...d, departureDate: e.target.value }))} />
              </label>{err("departureDate")}
            </div>
          </div>
          {nights > 0 && <span className="hint -mt-2">{t.stay.nights(nights)}</span>}
          <div className="card-tight flex items-center justify-between gap-3">
            <div><div className="font-medium">{t.stay.adults}</div><div className="text-xs muted">{t.stay.adultsHint}</div></div>
            <div className="stepper">
              <button type="button" aria-label="−" disabled={draft.adults.length <= 1} onClick={() => setAdultsCount(draft.adults.length - 1)}>−</button>
              <output aria-live="polite">{draft.adults.length}</output>
              <button type="button" className="plus" aria-label="+" disabled={draft.adults.length >= 20} onClick={() => setAdultsCount(draft.adults.length + 1)}>+</button>
            </div>
          </div>
        </div>
        <div className="g-foot">
          <button type="button" className="btn btn-p btn-lg btn-block" onClick={() => validateStay() && startAdult(0)}>{t.common.continue}</button>
        </div>
      </>
    );
  } else if (draft.step === "scan") {
    const busy = scanStage !== "idle";
    const live = camera.state === "live" && !busy;
    screen = (
      <div className="flex flex-1 flex-col bg-[#121310] text-white">
        {head(() => (draft.current === 0 ? go("stay") : go("companions")), true)}
        <div className="g-body items-center text-center">
          <h1 className="title">{draft.current === 0 ? t.scan.title : t.scan.titleFor(draft.current + 1)}</h1>
          <p className="max-w-[340px] text-[14px] text-[#DADBD4]">{t.scan.guide}</p>
          <div className="scan-frame relative w-full max-w-[400px] overflow-hidden rounded-[22px]" style={{ background: "linear-gradient(135deg,#2C3B6B,#1E2A52)" }}>
            {camera.state !== "unavailable" && (
              <video
                ref={camera.videoRef}
                className="absolute inset-0 h-full w-full object-cover"
                style={{ transform: camera.mirrored ? "scaleX(-1)" : undefined, opacity: camera.state === "live" ? 1 : 0 }}
                playsInline
                muted
                autoPlay
                aria-label={t.scan.frame}
              />
            )}
            <div className="pointer-events-none absolute inset-x-[6%] bottom-[8%] flex h-[30%] items-end justify-center rounded-[10px] border-2 border-dashed border-[#F3D58E] pb-1.5" style={{ boxShadow: "0 0 0 999px rgba(0,0,0,.28)" }}>
              {camera.state === "unavailable" && (
                <span className="mono px-2 text-start text-[10.5px] leading-[1.5] text-[#F3D58E]" dir="ltr">P&lt;FRADUBOIS&lt;&lt;CLAIRE&lt;MARIE&lt;&lt;&lt;&lt;<br />21AB345674FRA8803142F31…</span>
              )}
            </div>
            {camera.state === "live" && (
              <span className="pointer-events-none absolute inset-x-0 bottom-[calc(38%+6px)] text-center">
                <span className="rounded-full bg-black/60 px-2.5 py-1 text-[11px] text-[#F3D58E]">{t.scan.frame}</span>
              </span>
            )}
            {(busy || camera.state === "starting") && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/60" role="status">
                <span className="h-9 w-9 animate-spin rounded-full border-[3px] border-white/30 border-t-white" />
                {busy && <span className="text-sm">{scanStage === "loading" ? t.scan.loadingReader : t.scan.reading}</span>}
              </div>
            )}
          </div>
          {camera.state === "unavailable" && <p className="max-w-[340px] text-[13px] text-[#F3D58E]">{t.scan.noCamera}</p>}
          <div className="flex w-full max-w-[400px] items-start gap-3 rounded-[16px] p-3.5 text-start" style={{ background: "rgba(232,244,236,.12)", border: "1px solid rgba(160,214,180,.35)" }} data-testid="scan-privacy">
            <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-[#2F5D46] text-white"><Icon name="lock" className="ico-s" /></span>
            <span className="flex flex-col gap-0.5">
              <strong className="text-[14px]">{t.scan.privacyTitle}</strong>
              <span className="text-[13px] text-[#DADBD4]">{t.scan.privacyBody}</span>
            </span>
          </div>
        </div>
        <div className="g-foot g-foot-flow items-center">
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="sr-only" onChange={onFile} tabIndex={-1} aria-hidden="true" />
          <input ref={galleryRef} type="file" accept="image/*" className="sr-only" onChange={onFile} data-testid="scan-input" tabIndex={-1} aria-hidden="true" />
          {camera.state === "unavailable" ? (
            <button type="button" className="btn btn-lg btn-block" style={{ borderColor: "#fff" }} disabled={busy} onClick={() => { warmUpScanner(); fileRef.current?.click(); }}>
              <Icon name="camera" />{t.scan.takePhoto}
            </button>
          ) : (
            <button type="button" className="btn btn-lg btn-block" style={{ borderColor: "#fff" }} disabled={!live} onClick={() => void onCapture()}>
              <Icon name="camera" />{t.scan.capture}
            </button>
          )}
          <div className="flex w-full gap-2">
            <button type="button" className="btn btn-block" style={{ background: "rgba(255,255,255,.1)", borderColor: "transparent", color: "#fff" }} disabled={busy} onClick={() => { warmUpScanner(); galleryRef.current?.click(); }}>
              <Icon name="upload" className="ico-s" />{t.scan.choose}
            </button>
            {camera.canFlip && camera.state !== "unavailable" && (
              <button type="button" className="btn flex-none" style={{ background: "rgba(255,255,255,.1)", borderColor: "transparent", color: "#fff" }} disabled={busy} onClick={camera.flip} aria-label={t.scan.flip} title={t.scan.flip}>
                <Icon name="refresh" className="ico-s" />
              </button>
            )}
          </div>
          <button type="button" className="btn btn-block" style={{ background: "transparent", borderColor: "rgba(255,255,255,.25)", color: "#fff" }} disabled={busy} onClick={() => go("review")}>
            {t.scan.typeInstead}
          </button>
        </div>
      </div>
    );
  } else if (draft.step === "scanRead") {
    screen = (
      <>
        {head(() => go("scan"))}
        <div className="g-body pt-6">
          <div className="flex items-center gap-3.5">
            <span className="flex h-14 w-14 flex-none items-center justify-center rounded-full bg-[var(--green)] text-white"><Icon name="check" className="ico-l" /></span>
            <div><h1 className="title text-[23px]">{t.scanRead.title}</h1><span className="text-[13px] muted">{t.scanRead.found(draft.lastScanCount)}</span></div>
          </div>
          <div className="card flex flex-col gap-4 bg-[var(--ink)] text-white">
            <span className="text-xs uppercase tracking-[.06em] text-[#B5B7AE]">{adult.documentType ? t.docTypes[adult.documentType] : ""}</span>
            <div>
              <div className="text-[22px] font-semibold">{`${adult.firstNames} ${adult.lastName}`.trim() || "—"}</div>
              <div className="mono text-[13px] text-[#E2C27A]">{adult.documentNumber}</div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="card-tight"><div className="text-xs muted">{t.review.dob}</div><div className="text-[13px] font-medium">{adult.dateOfBirth ? formatDate(adult.dateOfBirth, t.locale, { day: "2-digit", month: "2-digit", year: "numeric" }) : "—"}</div></div>
            <div className="card-tight"><div className="text-xs muted">{t.review.sex}</div><div className="text-[13px] font-medium">{adult.sex === "F" ? t.review.female : adult.sex === "M" ? t.review.male : "—"}</div></div>
            <div className="card-tight"><div className="text-xs muted">{t.review.nationality}</div><div className="truncate text-[13px] font-medium">{countries.find((c) => c.code === adult.nationality)?.name ?? "—"}</div></div>
          </div>
          <div className="note n-warn"><Icon name="alert" /><span>{t.scanRead.pobNote}</span></div>
        </div>
        <div className="g-foot">
          <button type="button" className="btn btn-p btn-lg btn-block" onClick={() => go("review")}>{t.scanRead.check}</button>
          <button type="button" className="btn btn-ghost btn-block" onClick={() => go("scan")}>{t.scanRead.scanAgain}</button>
        </div>
      </>
    );
  } else if (draft.step === "scanFailed") {
    screen = (
      <>
        {head(() => go("scan"))}
        <div className="g-body pt-6">
          <div className="flex items-center gap-3.5">
            <span className="flex h-14 w-14 flex-none items-center justify-center rounded-full bg-[#FFF1D6] text-[#8A5A00]"><Icon name="camera" className="ico-l" /></span>
            <div><h1 className="title text-[23px]">{t.scanFailed.title}</h1><span className="text-[13px] muted">{t.scanFailed.sub}</span></div>
          </div>
          <div className="card flex flex-col gap-4">
            {t.scanFailed.tips.map((tip, i) => (
              <div key={tip} className="flex items-center gap-3.5 text-[13px]"><span className="dot-num">{i + 1}</span><span>{tip}</span></div>
            ))}
          </div>
        </div>
        <div className="g-foot">
          <button type="button" className="btn btn-p btn-lg btn-block" onClick={() => go("scan")}>{t.scanFailed.tryAgain}</button>
          <button type="button" className="btn btn-lg btn-block" onClick={() => go("review")}>{t.scanFailed.type}</button>
        </div>
      </>
    );
  } else if (draft.step === "review") {
    const scanned = (f: string) => adult.scannedFields.includes(f);
    const cls = (f: string) => `input ${errors[f] ? "err" : scanned(f) ? "scan" : ""}`;
    screen = (
      <>
        {head(() => go("scan"))}
        <div className="g-body pt-4">
          <div>
            <h1 className="title">{draft.current === 0 ? t.review.title : t.review.titleFor(draft.current + 1)}</h1>
            {adult.scannedFields.length > 0 && <p className="text-[13px] muted">{t.review.sub}</p>}
          </div>
          <div className="flex flex-col gap-2.5">
            <div className="field"><label className="field"><span className="label">{t.review.lastName}</span>
              <input className={cls("lastName")} value={adult.lastName} autoComplete="family-name" onChange={(e) => editField("lastName", e.target.value)} /></label>{err("lastName")}</div>
            <div className="field"><label className="field"><span className="label">{t.review.firstNames}</span>
              <input className={cls("firstNames")} value={adult.firstNames} autoComplete="given-name" onChange={(e) => editField("firstNames", e.target.value)} /></label>{err("firstNames")}</div>
          </div>
          <div className="grid grid-cols-[1fr_auto] items-start gap-2.5">
            <div className="field"><label className="field"><span className="label">{t.review.dob}</span>
              <input type="date" className={cls("dateOfBirth")} value={adult.dateOfBirth} max={todayIso()} onChange={(e) => editField("dateOfBirth", e.target.value)} /></label>{err("dateOfBirth")}</div>
            <div className="field"><span className="label">{t.review.sex}</span>
              <div className="seg" style={{ background: errors.sex ? "var(--danger-soft)" : undefined }} role="group" aria-label={t.review.sex}>
                <button type="button" aria-pressed={adult.sex === "F"} onClick={() => editField("sex", "F")}>{t.review.female}</button>
                <button type="button" aria-pressed={adult.sex === "M"} onClick={() => editField("sex", "M")}>{t.review.male}</button>
              </div></div>
          </div>
          <div className="field"><label className="field"><span className="label">{t.review.pob}</span>
            <input className={cls("placeOfBirth")} value={adult.placeOfBirth} placeholder={t.review.pobPlaceholder} onChange={(e) => editField("placeOfBirth", e.target.value)} /></label>{err("placeOfBirth")}</div>
          <div className="field"><label className="field"><span className="label">{t.review.nationality}</span>
            <select className={cls("nationality")} value={adult.nationality} onChange={(e) => editField("nationality", e.target.value)}>
              <option value="">{t.review.choose}</option>
              {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select></label>{err("nationality")}</div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="field"><label className="field"><span className="label">{t.review.docType}</span>
              <select className={cls("documentType")} value={adult.documentType} onChange={(e) => editField("documentType", e.target.value)}>
                <option value="">{t.review.choose}</option>
                {DOCUMENT_TYPES.map((d) => <option key={d} value={d}>{t.docTypes[d]}</option>)}
              </select></label>{err("documentType")}</div>
            <div className="field"><label className="field"><span className="label">{t.review.docNumber}</span>
              <input className={`${cls("documentNumber")} mono`} dir="ltr" value={adult.documentNumber} autoCapitalize="characters" onChange={(e) => editField("documentNumber", e.target.value.toUpperCase())} /></label>{err("documentNumber")}</div>
          </div>
        </div>
        <div className="g-foot">
          <button type="button" className="btn btn-p btn-lg btn-block" onClick={() => validateReview() && go("questions")}>{t.common.continue}</button>
        </div>
      </>
    );
  } else if (draft.step === "questions") {
    screen = (
      <>
        {head(() => go("review"))}
        <div className="g-body pt-4">
          <div><h1 className="title">{t.questions.title}</h1><p className="text-[13px] muted">{t.questions.sub}</p></div>
          <div className="field"><label className="field"><span className="label">{t.questions.residence}</span>
            <select className={`input ${errors.countryOfResidence ? "err" : ""}`} value={adult.countryOfResidence} onChange={(e) => setAdult({ countryOfResidence: e.target.value })}>
              <option value="">{t.review.choose}</option>
              {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select></label>{err("countryOfResidence")}</div>
          <div className="grid grid-cols-[1.6fr_1fr] gap-2.5">
            <div className="field"><label className="field"><span className="label">{t.questions.address}</span>
              <input className={`input ${errors.address ? "err" : ""}`} value={adult.address} autoComplete="street-address" onChange={(e) => setAdult({ address: e.target.value })} /></label>{err("address")}</div>
            <div className="field"><label className="field"><span className="label">{t.questions.city}</span>
              <input className={`input ${errors.city ? "err" : ""}`} value={adult.city} autoComplete="address-level2" onChange={(e) => setAdult({ city: e.target.value })} /></label>{err("city")}</div>
          </div>
          <div className="field"><label className="field"><span className="label">{t.questions.occupation}</span>
            <select className={`input ${errors.occupation ? "err" : ""}`} value={adult.occupation} onChange={(e) => setAdult({ occupation: e.target.value as Adult["occupation"] })}>
              <option value="">{t.review.choose}</option>
              {OCCUPATIONS.map((o) => <option key={o} value={o}>{t.occupations[o]}</option>)}
            </select></label>{err("occupation")}</div>
          {draft.current === 0 && (
            <>
              <div className="field"><span className="label">{t.questions.purpose}</span>
                <div className="chips" role="group" aria-label={t.questions.purpose}>
                  {PURPOSES.map((p) => <button key={p} type="button" className="chip" aria-pressed={draft.purpose === p} onClick={() => setDraft((d) => ({ ...d, purpose: p }))}>{t.purposes[p]}</button>)}
                </div>{err("purpose")}</div>
              <div className="field"><span className="label">{t.questions.organisation}</span>
                <div className="flex flex-col gap-2" role="radiogroup" aria-label={t.questions.organisation}>
                  {ORGANISATIONS.map((o) => (
                    <button key={o} type="button" role="radio" className="choice" style={{ minHeight: 52 }} aria-checked={draft.organisation === o} onClick={() => setDraft((d) => ({ ...d, organisation: o }))}>
                      <span>{t.organisations[o]}</span><span className="radio-dot" />
                    </button>
                  ))}
                </div>{err("organisation")}</div>
            </>
          )}
        </div>
        <div className="g-foot">
          <button type="button" className="btn btn-p btn-lg btn-block" onClick={finishQuestions}>{t.common.continue}</button>
        </div>
      </>
    );
  } else if (draft.step === "companions") {
    const allFilled = draft.adults.every((a) => a.filled);
    screen = (
      <>
        {head(() => setDraft((d) => ({ ...d, current: 0, step: "questions" })))}
        <div className="g-body pt-4">
          <div><h1 className="title">{t.companions.title}</h1><p className="text-[13px] muted">{t.companions.sub}</p></div>
          {draft.adults.map((a, i) =>
            a.filled ? (
              <div key={i} className="card-tight flex items-center gap-3">
                <span className="av">{`${a.firstNames[0] ?? ""}${a.lastName[0] ?? ""}`.toUpperCase()}</span>
                <div className="min-w-0 flex-1"><div className="truncate font-medium">{fullName(a, i)}</div><div className="text-xs muted">{i === 0 ? `${t.companions.you} · ` : ""}{a.documentType ? t.docTypes[a.documentType] : ""}</div></div>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setDraft((d) => ({ ...d, current: i })); go("review"); }}>{t.companions.editDetails}</button>
              </div>
            ) : (
              <div key={i} className="card-tight flex items-center gap-3" style={{ border: "1.5px dashed #C9C7BF", boxShadow: "none", background: "transparent" }}>
                <span className="av" style={{ background: "var(--fill)", color: "var(--muted)" }}>{i + 1}</span>
                <div className="min-w-0 flex-1"><div className="font-medium">{t.companions.adult(i + 1)}</div><div className="text-xs muted">{t.companions.notStarted}</div></div>
                {i > 0 && <button type="button" className="btn btn-sm btn-ghost" onClick={() => setDraft((d) => ({ ...d, adults: d.adults.filter((_, j) => j !== i), sworn: d.sworn.filter((_, j) => j !== i) }))}>{t.companions.remove}</button>}
                <button type="button" className="btn btn-sm btn-dark" onClick={() => startAdult(i)}><Icon name="camera" className="ico-s" />{t.companions.scan}</button>
              </div>
            ),
          )}
          {draft.adults.length < 20 && (
            <button type="button" className="flex items-center gap-2 self-start px-1 text-[13px] font-medium text-[var(--green)]" onClick={() => setAdultsCount(draft.adults.length + 1)}>
              <span className="round" style={{ width: 32, height: 32, background: "var(--green-soft)", boxShadow: "none", color: "var(--green)" }}><Icon name="plus" className="ico-s" /></span>
              {t.companions.add}
            </button>
          )}
          <div className="card-tight flex items-center justify-between gap-3">
            <div><div className="font-medium">{t.companions.children}</div><div className="text-xs muted">{t.companions.childrenSub}</div></div>
            <div className="stepper">
              <button type="button" aria-label="−" disabled={draft.childrenUnder18 <= 0} onClick={() => setDraft((d) => ({ ...d, childrenUnder18: d.childrenUnder18 - 1 }))}>−</button>
              <output aria-live="polite">{draft.childrenUnder18}</output>
              <button type="button" className="plus" aria-label="+" disabled={draft.childrenUnder18 >= 20} onClick={() => setDraft((d) => ({ ...d, childrenUnder18: d.childrenUnder18 + 1 }))}>+</button>
            </div>
          </div>
          {!allFilled && <div className="note n-info mt-auto"><Icon name="info" /><span>{t.companions.missing}</span></div>}
        </div>
        <div className="g-foot">
          <button type="button" className="btn btn-p btn-lg btn-block" disabled={!allFilled} onClick={() => go("sign", { current: Math.max(0, signer) })}>
            {t.common.continue}
          </button>
        </div>
      </>
    );
  } else {
    const a = draft.adults[signIndex];
    const isLast = draft.adults.every((x, i) => i === signIndex || (x.signaturePng && draft.sworn[i]));
    const multi = draft.adults.length > 1;
    screen = (
      <>
        {head(() => go("companions"))}
        <div className="g-body pt-4">
          <h1 className="title">{multi ? t.sign.titleFor(fullName(a, signIndex)) : t.sign.title}</h1>
          {multi && signIndex > 0 && <div className="note n-info"><Icon name="user" /><span>{t.sign.hand(fullName(a, signIndex))}</span></div>}
          <div className="card-tight flex items-center gap-3">
            <img className="thumb" src={cover} alt="" />
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{fullName(a, signIndex)}</div>
              <div className="text-xs muted">{formatDate(draft.arrivalDate, t.locale)} → {formatDate(draft.departureDate, t.locale)} · {t.stay.nights(nightsBetween(draft.arrivalDate, draft.departureDate))}</div>
            </div>
          </div>
          <SignaturePad
            key={signIndex}
            value={a.signaturePng}
            invalid={!!errors.signature}
            clearLabel={t.sign.clear}
            hint={t.sign.hint}
            onChange={(png) => setDraft((d) => ({ ...d, adults: d.adults.map((x, i) => (i === signIndex ? { ...x, signaturePng: png } : x)) }))}
          />
          {err("signature")}
          <button type="button" className="flex items-start gap-3 text-start text-[13px]" onClick={() => setDraft((d) => ({ ...d, sworn: d.sworn.map((s, i) => (i === signIndex ? !s : s)) }))} aria-pressed={!!draft.sworn[signIndex]}>
            <span className="checkbox" data-on={!!draft.sworn[signIndex]}>{draft.sworn[signIndex] && <Icon name="check" className="ico-s" />}</span>
            <span>{t.sign.sworn}</span>
          </button>
          {err("sworn")}
          <span className="text-xs muted">{t.sign.signedAt(property.city, formatDate(todayIso(), t.locale, { day: "numeric", month: "long", year: "numeric" }))}</span>
          {offline && (
            <div className="note n-dark" role="status">
              <Icon name="wifiOff" className="text-[var(--brass-light)]" />
              <div><div className="font-medium">{t.errors.offlineTitle}</div><div className="text-xs text-[#B5B7AE]">{t.errors.offlineBody}</div></div>
            </div>
          )}
          {submitError && <div className="note n-bad" role="alert"><Icon name="alert" /><span>{submitError}</span></div>}
        </div>
        <div className="g-foot">
          <button type="button" className="btn btn-p btn-lg btn-block" disabled={sending || offline} onClick={signNext}>
            {offline ? <><Icon name="refresh" />{t.errors.waiting}</> : sending ? t.sign.sending : isLast ? <>{t.sign.send}<Icon name="forward" className="flip-rtl" /></> : t.sign.next}
          </button>
        </div>
      </>
    );
  }

  return (
    <div className="guest-shell">
      <main className="guest-phone" dir={t.dir} lang={lang} ref={topRef}>
        {screen}
      </main>
    </div>
  );
}
