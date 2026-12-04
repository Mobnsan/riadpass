"use client";

import { useState } from "react";
import { useFormAction } from "@/components/use-form-action";
import { EmailSuggestion, Field } from "@/components/field";
import { Icon } from "@/components/icons";
import { useUiLang } from "@/components/ui-lang-provider";
import { PlanPicker } from "@/components/plans";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth-rules";
import type { Plan } from "@/lib/plans";
import { AMENITIES, AMENITY_LABELS, KIND_LABELS, PROPERTY_KINDS } from "@/lib/property-setup";
import {
  addMemberAction,
  addPropertyAction,
  changePasswordAction,
  choosePlanAction,
  type FormState,
  removeMemberAction,
  renameOrganizationAction,
  resetMemberPasswordAction,
  type SecretState,
  setAccessAction,
  updatePropertyAction,
} from "./manage-actions";

function Result({ state }: { state: FormState }) {
  if (state.error) return <div className="note n-bad" role="alert"><Icon name="alert" />{state.error}</div>;
  if (state.ok) return <div className="note n-info" role="status"><Icon name="check" />{state.ok}</div>;
  return null;
}

export function AddPropertyForm({ disabled }: { disabled: boolean }) {
  const { t } = useUiLang();
  const [state, action, pending] = useFormAction(addPropertyAction, {});
  const err = (f: string) => state.fields?.[f];
  return (
    <form onSubmit={action} className="flex flex-col gap-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="name" label={t("Property name")} placeholder={t("e.g. Dar Bab Doukkala")} error={err("name")} disabled={disabled} />
        <Field name="city" label={t("City")} placeholder={t("e.g. Fès")} error={err("city")} disabled={disabled} />
        <Field name="address" label={t("Address")} placeholder={t("Optional")} error={err("address")} disabled={disabled} />
        <Field name="phone" label={t("Reception phone")} placeholder={t("Optional")} type="tel" error={err("phone")} disabled={disabled} />
      </div>
      <Result state={state} />
      <button className="btn btn-p self-start" disabled={disabled || pending}><Icon name="plus" className="ico-s" />{pending ? t("Adding…") : t("Add property")}</button>
    </form>
  );
}

export type SettingsValues = {
  id: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  stdnNumber: string;
  languages: string[];
  qrHourlyLimit: number;
  linkExpiryDays: number;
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

const LANGUAGE_LABELS: Record<string, string> = { fr: "Français", en: "English", es: "Español", ar: "العربية" };

function TextArea({ name, label, defaultValue, error, hint, maxLength, rows = 4 }: { name: string; label: string; defaultValue: string; error?: string; hint?: string; maxLength: number; rows?: number }) {
  const [count, setCount] = useState(defaultValue.length);
  const id = `f-${name}`;
  return (
    <div className="field">
      <label className="label" htmlFor={id}>{label}</label>
      <textarea id={id} name={name} className={`input ${error ? "err" : ""}`} rows={rows} maxLength={maxLength} defaultValue={defaultValue} onChange={(e) => setCount(e.target.value.length)} aria-invalid={!!error} aria-describedby={`${id}-note`} />
      <span id={`${id}-note`} className={error ? "err-msg" : "hint"}>{error ?? `${hint ? `${hint} · ` : ""}${count}/${maxLength}`}</span>
    </div>
  );
}

export function PropertySettingsForm({ values }: { values: SettingsValues }) {
  const { t } = useUiLang();
  const [state, action, pending] = useFormAction(updatePropertyAction, {});
  const err = (f: string) => state.fields?.[f];
  return (
    <form onSubmit={action} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="id" value={values.id} />
      <section className="card flex flex-col gap-4" id="about">
        <div>
          <h2 className="h2">{t("About your place")}</h2>
          <p className="text-[13px] muted">{t("Guests see this when they open their check-in link.")}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="name" label={t("Name guests see")} defaultValue={values.name} error={err("name")} />
          <div className="field">
            <label className="label" htmlFor="f-kind">{t("Type of property")}</label>
            <select id="f-kind" className="input fill" name="kind" defaultValue={values.kind}>
              {PROPERTY_KINDS.map((k) => (
                <option key={k} value={k}>{t(KIND_LABELS[k])}</option>
              ))}
            </select>
          </div>
          <Field name="rooms" label={t("Number of rooms")} type="number" min={1} max={1000} inputMode="numeric" defaultValue={values.rooms ?? ""} error={err("rooms")} />
        </div>
        <TextArea name="description" label={t("Short description")} defaultValue={values.description} error={err("description")} maxLength={1200} hint={t("A few words on the house, the area and what makes it special.")} />
      </section>

      <section className="card flex flex-col gap-4" id="contact">
        <h2 className="h2">{t("Location and contact")}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="address" label={t("Address")} defaultValue={values.address} error={err("address")} />
          <Field name="city" label={t("City")} defaultValue={values.city} error={err("city")} />
          <Field name="phone" label={t("Reception phone")} type="tel" defaultValue={values.phone} error={err("phone")} />
          <Field name="whatsapp" label={t("WhatsApp for guests")} type="tel" placeholder="+212 6…" defaultValue={values.whatsapp} error={err("whatsapp")} />
          <Field name="email" label={t("Email for guests")} type="email" defaultValue={values.email} error={err("email")} />
          <Field name="website" label={t("Website")} type="url" inputMode="url" placeholder="https://" defaultValue={values.website} error={err("website")} />
        </div>
      </section>

      <section className="card flex flex-col gap-4" id="arrival">
        <div>
          <h2 className="h2">{t("Arrival information")}</h2>
          <p className="text-[13px] muted">{t("Shown to guests once they've sent their form.")}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="checkInFrom" label={t("Check-in from")} type="time" defaultValue={values.checkInFrom} error={err("checkInFrom")} />
          <Field name="checkOutUntil" label={t("Check-out until")} type="time" defaultValue={values.checkOutUntil} error={err("checkOutUntil")} />
          <Field name="wifiName" label={t("Wi-Fi name")} defaultValue={values.wifiName} error={err("wifiName")} autoComplete="off" />
          <Field name="wifiPassword" label={t("Wi-Fi password")} defaultValue={values.wifiPassword} error={err("wifiPassword")} autoComplete="off" />
        </div>
        <TextArea name="houseRules" label={t("House rules")} defaultValue={values.houseRules} error={err("houseRules")} maxLength={1500} rows={3} hint={t("For example quiet hours, smoking, visitors.")} />
      </section>

      <section className="card flex flex-col gap-4" id="amenities">
        <h2 className="h2">{t("What you offer")}</h2>
        <div className="flex flex-wrap gap-2">
          {AMENITIES.map((a) => (
            <label key={a} className="chip-check">
              <input type="checkbox" name="amenities" value={a} defaultChecked={values.amenities.includes(a)} />
              <span>{t(AMENITY_LABELS[a])}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="card flex flex-col gap-4" id="checkin">
        <h2 className="h2">{t("Guest check-in")}</h2>
        <fieldset className="flex flex-col gap-2">
          <legend className="label mb-2">{t("Languages offered to guests")}</legend>
          <div className="flex flex-wrap gap-2">
            {Object.entries(LANGUAGE_LABELS).map(([code, label]) => (
              <label key={code} className="chip-check">
                <input type="checkbox" name="languages" value={code} defaultChecked={values.languages.includes(code)} />
                <span>{label}</span>
              </label>
            ))}
          </div>
          {err("languages") ? <span className="err-msg">{err("languages")}</span> : <span className="hint">{t("Guests can also pick any other language from the full list.")}</span>}
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="linkExpiryDays" label={t("Personal links stay open (days)")} type="number" min={1} max={90} defaultValue={values.linkExpiryDays} error={err("linkExpiryDays")} />
          <Field name="qrHourlyLimit" label={t("Reception QR: forms per hour")} type="number" min={1} max={500} defaultValue={values.qrHourlyLimit} error={err("qrHourlyLimit")} hint={t("Stops abuse if someone shares a photo of your QR code.")} />
        </div>
      </section>

      <section className="card flex flex-col gap-4" id="official">
        <h2 className="h2">{t("Official details")}</h2>
        <Field name="stdnNumber" label={t("STDN establishment number")} defaultValue={values.stdnNumber} error={err("stdnNumber")} hint={t("Printed on declarations once STDN export is available.")} />
      </section>

      <div className="setup-save">
        <Result state={state} />
        <button className="btn btn-p" disabled={pending}>{pending ? t("Saving…") : t("Save changes")}</button>
      </div>
    </form>
  );
}

export function ChoosePlanForm({ current, note }: { current: string; note: Record<string, string | null> }) {
  const { t } = useUiLang();
  const [state, action, pending] = useFormAction(choosePlanAction, {});
  return (
    <form onSubmit={action} className="flex flex-col gap-4">
      <PlanPicker value={current} note={(plan: Plan) => note[plan.code] ?? null} />
      <Result state={state} />
      <button className="btn btn-p self-start" disabled={pending}>{pending ? t("Saving…") : t("Switch to the selected plan")}</button>
    </form>
  );
}

export function RenameOrganizationForm({ name }: { name: string }) {
  const { t } = useUiLang();
  const [state, action, pending] = useFormAction(renameOrganizationAction, {});
  return (
    <form onSubmit={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <Field name="organizationName" label={t("Business name")} defaultValue={name} error={state.fields?.organizationName} className="flex-1" />
      <button className="btn" disabled={pending}>{pending ? t("Saving…") : t("Save")}</button>
      {state.ok && <span className="text-[13px]" style={{ color: "var(--green)" }} role="status">{t("Saved")}</span>}
    </form>
  );
}

export function SecretCard({ name, email, password, loginUrl, intro }: { name: string; email: string; password: string; loginUrl: string; intro: string }) {
  const { t } = useUiLang();
  const [copied, setCopied] = useState(false);
  const message = t("Hello {name}, your RiadPass login:\n{url}\nEmail: {email}\nTemporary password: {password}\nYou'll choose your own password after logging in.", { name: name.split(" ")[0], url: loginUrl, email, password });
  return (
    <div className="card flex flex-col gap-3" style={{ background: "var(--ink)", color: "#fff" }} data-testid="temp-password">
      <p className="text-[14px] text-[#DADBD4]">{intro}</p>
      <div className="mono rounded-[14px] bg-white/10 px-4 py-3 text-[20px] tracking-[0.06em]" data-testid="temp-password-value">{password}</div>
      <p className="text-[12.5px] text-[#B5B7AE]">{t("Shown only once. They must choose their own password when they first log in.")}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-sm"
          onClick={async () => {
            await navigator.clipboard?.writeText(message).catch(() => undefined);
            setCopied(true);
          }}
        >
          <Icon name="copy" className="ico-s" />{copied ? t("Copied") : t("Copy login details")}
        </button>
        <a className="btn btn-sm" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
          <Icon name="phone" className="ico-s" />{t("Send on WhatsApp")}
        </a>
      </div>
    </div>
  );
}

export type PropertyOption = { id: string; name: string };

function PropertyChecks({ properties, selected, error }: { properties: PropertyOption[]; selected: string[]; error?: string }) {
  const { t } = useUiLang();
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="label mb-2">{t("Properties they work at")}</legend>
      <div className="flex flex-wrap gap-2">
        {properties.map((p) => (
          <label key={p.id} className="chip-check">
            <input type="checkbox" name="propertyIds" value={p.id} defaultChecked={selected.includes(p.id)} />
            <span>{p.name}</span>
          </label>
        ))}
      </div>
      {error ? <span className="err-msg">{error}</span> : <span className="hint">{t("Managers always see every property.")}</span>}
    </fieldset>
  );
}

export function AddMemberForm({ properties, loginUrl, defaultProperty }: { properties: PropertyOption[]; loginUrl: string; defaultProperty: string }) {
  const { t } = useUiLang();
  const [state, action, pending] = useFormAction(addMemberAction, {} as SecretState);
  const err = (f: string) => state.fields?.[f];
  return (
    <div className="flex flex-col gap-4">
      {state.password && state.email && (
        <SecretCard name={state.name ?? ""} email={state.email} password={state.password} loginUrl={loginUrl} intro={t("{name} can now log in with {email} and this temporary password:", { name: state.name ?? "", email: state.email })} />
      )}
      <form onSubmit={action} className="flex flex-col gap-4" noValidate key={state.password ?? "form"}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="name" label={t("Name")} placeholder={t("e.g. Salma Idrissi")} error={err("name")} />
          <Field name="email" label={t("Email")} type="email" placeholder={t("They log in with this")} error={err("email")} />
        </div>
        <EmailSuggestion suggestion={state.suggestion} warned={state.warned} label={state.suggestion ? t("Use {email}", { email: state.suggestion }) : undefined} />
        <fieldset className="flex flex-col gap-2">
          <legend className="label mb-2">{t("Role")}</legend>
          <div className="flex flex-wrap gap-2">
            <label className="chip-check"><input type="radio" name="role" value="receptionist" defaultChecked /><span>{t("Receptionist")}</span></label>
            <label className="chip-check"><input type="radio" name="role" value="manager" /><span>{t("Manager")}</span></label>
          </div>
          <span className="hint">{t("Receptionists review guest forms at their properties. Managers also manage properties, team and plan.")}</span>
        </fieldset>
        <PropertyChecks properties={properties} selected={[defaultProperty]} error={err("propertyIds")} />
        {state.error && <div className="note n-bad" role="alert">{state.error}</div>}
        <button className="btn btn-p self-start" disabled={pending}><Icon name="plus" className="ico-s" />{pending ? t("Adding…") : t("Add to team")}</button>
      </form>
    </div>
  );
}

export function MemberControls({
  member,
  properties,
  loginUrl,
}: {
  member: { id: string; name: string; email: string; role: "receptionist" | "manager"; propertyIds: string[] };
  properties: PropertyOption[];
  loginUrl: string;
}) {
  const { t } = useUiLang();
  const [accessState, accessAction, accessPending] = useFormAction(setAccessAction, {});
  const [resetState, resetAction, resetPending] = useFormAction(resetMemberPasswordAction, {} as SecretState);
  const [removeState, removeAction, removePending] = useFormAction(removeMemberAction, {});
  return (
    <div className="flex flex-col gap-5 border-t border-[var(--line)] pt-4">
      <form onSubmit={accessAction} className="flex flex-col gap-3">
        <input type="hidden" name="id" value={member.id} />
        <fieldset className="flex flex-col gap-2">
          <legend className="label mb-2">{t("Role")}</legend>
          <div className="flex flex-wrap gap-2">
            <label className="chip-check"><input type="radio" name="role" value="receptionist" defaultChecked={member.role === "receptionist"} /><span>{t("Receptionist")}</span></label>
            <label className="chip-check"><input type="radio" name="role" value="manager" defaultChecked={member.role === "manager"} /><span>{t("Manager")}</span></label>
          </div>
        </fieldset>
        <PropertyChecks properties={properties} selected={member.propertyIds} />
        <Result state={accessState} />
        <button className="btn btn-sm self-start" disabled={accessPending}>{accessPending ? t("Saving…") : t("Save access")}</button>
      </form>
      <div className="flex flex-col gap-3">
        {resetState.password && (
          <SecretCard name={member.name} email={member.email} password={resetState.password} loginUrl={loginUrl} intro={t("New temporary password for {name}:", { name: member.name })} />
        )}
        {resetState.error && <div className="note n-bad" role="alert">{resetState.error}</div>}
        {removeState.error && <div className="note n-bad" role="alert">{removeState.error}</div>}
        <div className="flex flex-wrap gap-2">
          <form onSubmit={resetAction}>
            <input type="hidden" name="id" value={member.id} />
            <input type="hidden" name="email" value={member.email} />
            <input type="hidden" name="name" value={member.name} />
            <button className="btn btn-sm" disabled={resetPending}><Icon name="refresh" className="ico-s" />{resetPending ? t("Resetting…") : t("Reset password")}</button>
          </form>
          <form
            onSubmit={(e) => {
              if (window.confirm(t("Remove {name} from your team? They will no longer be able to log in.", { name: member.name }))) removeAction(e);
              else e.preventDefault();
            }}
          >
            <input type="hidden" name="id" value={member.id} />
            <button className="btn btn-sm btn-danger" disabled={removePending}><Icon name="close" className="ico-s" />{removePending ? t("Removing…") : t("Remove")}</button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function PasswordForm({ needsCurrent, forced }: { needsCurrent: boolean; forced: boolean }) {
  const { t } = useUiLang();
  const [state, action, pending] = useFormAction(changePasswordAction, {});
  const err = (f: string) => state.fields?.[f];
  return (
    <form onSubmit={action} className="flex flex-col gap-4" noValidate>
      {needsCurrent && <Field name="current" label={t("Current password")} type="password" autoComplete="current-password" error={err("current")} />}
      <Field name="password" label={t("New password")} type="password" autoComplete="new-password" error={err("password")} hint={t("At least {n} characters", { n: MIN_PASSWORD_LENGTH })} />
      <Field name="confirm" label={t("New password again")} type="password" autoComplete="new-password" error={err("confirm")} />
      <Result state={state} />
      <button className="btn btn-p self-start" disabled={pending}>{pending ? t("Saving…") : forced ? t("Save and continue") : t("Change password")}</button>
    </form>
  );
}
