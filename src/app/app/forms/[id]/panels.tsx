"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { useUiLang } from "@/components/ui-lang-provider";
import { countryOptions } from "@/lib/countries";
import { DOCUMENT_TYPES } from "@/lib/domain";
import type { GuestDetail } from "@/lib/staff";
import { type ActionState, confirmAction, editAction, rejectAction } from "../../actions";

const DOC_LABEL: Record<string, string> = { passport: "Passport", cnie: "CNIE", residence_permit: "Residence permit", other: "Other" };

function Check({ name, children }: { name: string; children: React.ReactNode }) {
  const [on, setOn] = useState(false);
  return (
    <label className="flex cursor-pointer items-start gap-3 text-[13px]">
      <input type="checkbox" name={name} className="sr-only" checked={on} onChange={(e) => setOn(e.target.checked)} />
      <span className="checkbox" data-on={on} aria-hidden="true">{on && <Icon name="check" className="ico-s" />}</span>
      <span>{children}</span>
    </label>
  );
}

export function ConfirmPanel({ id, documentNumber, room }: { id: string; documentNumber: string; room: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(confirmAction, {});
  const { t } = useUiLang();
  return (
    <form action={action} className="card flex flex-col gap-3.5">
      <input type="hidden" name="id" value={id} />
      <h2 className="h2">{t("Before you confirm")}</h2>
      <Check name="present">{t("The guest is here with the document")}</Check>
      <Check name="photo">{t("The photo and name match the person")}</Check>
      <Check name="number">{t("The number matches")} <span className="mono" dir="ltr">{documentNumber}</span></Check>
      <label className="field">
        <span className="label">{t("Room")}</span>
        <input className="input fill" name="room" defaultValue={room} placeholder={t("e.g. 4 or Safran")} />
      </label>
      {state.error && !pending && <div className="note n-bad" role="alert">{state.error}</div>}
      <button className="btn btn-p btn-lg" disabled={pending}>
        <Icon name="check" />
        {pending ? t("Confirming…") : t("Confirm form")}
      </button>
    </form>
  );
}

const REASONS = ["Document doesn't match the person", "Not a guest of the riad", "Duplicate form", "Details are wrong, guest will fill again"];

export function RejectPanel({ id }: { id: string }) {
  const { t } = useUiLang();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(t(REASONS[0]));
  const [state, action, pending] = useActionState<ActionState, FormData>(rejectAction, {});
  if (!open) {
    return (
      <button type="button" className="btn btn-bad" onClick={() => setOpen(true)}>
        <Icon name="close" className="ico-s" />
        {t("Reject this form")}
      </button>
    );
  }
  return (
    <form action={action} className="card flex flex-col gap-3" style={{ background: "var(--danger-soft)", boxShadow: "none" }}>
      <input type="hidden" name="id" value={id} />
      <h2 className="h2" style={{ color: "#7e1d15" }}>{t("Reject this form")}</h2>
      <div className="flex flex-col gap-2">
        {REASONS.map((key) => t(key)).map((r) => (
          <button key={r} type="button" className="choice" style={{ minHeight: 46, fontSize: 13 }} aria-pressed={reason === r} onClick={() => setReason(r)}>
            <span>{r}</span>
            <span className="radio-dot" />
          </button>
        ))}
      </div>
      <input type="hidden" name="reason" value={reason} />
      <p className="text-xs" style={{ color: "#7e1d15" }}>{t("Rejected forms never go into the STDN file. The guest is not notified.")}</p>
      {state.error && !pending && <div className="note n-bad" role="alert">{state.error}</div>}
      <div className="flex gap-2">
        <button type="button" className="btn flex-1" onClick={() => setOpen(false)}>{t("Cancel")}</button>
        <button className="btn btn-bad flex-1" disabled={pending}>{pending ? t("Rejecting…") : t("Reject")}</button>
      </div>
    </form>
  );
}

export function EditForm({ guest: g }: { guest: GuestDetail }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(editAction, {});
  const { t, lang } = useUiLang();
  const countries = useMemo(() => countryOptions(lang), [lang]);
  const text = (name: keyof GuestDetail, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="field">
      <span className="label">{t(label)}</span>
      <input className="input fill" name={name} defaultValue={String(g[name] ?? "")} required {...extra} />
    </label>
  );
  const country = (name: "nationality" | "countryOfResidence", label: string) => (
    <label className="field">
      <span className="label">{t(label)}</span>
      <select className="input fill" name={name} defaultValue={g[name]} required>
        {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
      </select>
    </label>
  );
  return (
    <form action={action} className="card flex flex-col gap-5">
      <input type="hidden" name="id" value={g.id} />
      <h2 className="h2">{t("Identity")}</h2>
      <div className="grid gap-3.5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
        {text("lastName", "Last name")}
        {text("firstNames", "First names")}
        <label className="field">
          <span className="label">{t("Sex")}</span>
          <select className="input fill" name="sex" defaultValue={g.sex}>
            <option value="F">{t("Female")}</option>
            <option value="M">{t("Male")}</option>
          </select>
        </label>
        {text("dateOfBirth", "Date of birth", { type: "date" })}
        {text("placeOfBirth", "Place of birth")}
        {country("nationality", "Nationality")}
        <label className="field">
          <span className="label">{t("Document")}</span>
          <select className="input fill" name="documentType" defaultValue={g.documentType}>
            {DOCUMENT_TYPES.map((d) => <option key={d} value={d}>{t(DOC_LABEL[d])}</option>)}
          </select>
        </label>
        {text("documentNumber", "Document number", { className: "input fill mono" })}
      </div>
      <h2 className="h2">{t("Stay and residence")}</h2>
      <div className="grid gap-3.5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
        {text("arrivalDate", "Arrival", { type: "date" })}
        {text("departureDate", "Departure", { type: "date" })}
        <label className="field">
          <span className="label">{t("Room")}</span>
          <input className="input fill" name="room" defaultValue={g.room} />
        </label>
        {country("countryOfResidence", "Country of residence")}
        {text("address", "Address")}
        {text("city", "City")}
      </div>
      {state.error && !pending && <div className="note n-bad" role="alert">{state.error}</div>}
      <div className="flex flex-wrap justify-end gap-2.5">
        <Link href={`/app/forms/${g.id}`} className="btn">{t("Cancel")}</Link>
        <button className="btn btn-p" disabled={pending}>{pending ? t("Saving…") : t("Save changes")}</button>
      </div>
    </form>
  );
}
