"use client";

import { useActionState, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { useUiLang } from "@/components/ui-lang-provider";
import { type ActionState, createLinkAction, regenerateQrAction } from "../actions";

export function CopyButton({ text, label, small = false, className = "" }: { text: string; label?: string; small?: boolean; className?: string }) {
  const { t } = useUiLang();
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }
  return (
    <button type="button" className={`btn ${small ? "btn-sm" : ""} ${className}`} onClick={copy} aria-live="polite">
      <Icon name={copied ? "check" : "copy"} className="ico-s" />
      {copied ? t("Copied") : (label ?? t("Copy"))}
    </button>
  );
}

export function NewLinkForm({ origin, defaultDays }: { origin: string; defaultDays: number }) {
  const [state, action, pending] = useActionState<ActionState & { token?: string }, FormData>(createLinkAction, {});
  const formRef = useRef<HTMLFormElement>(null);
  const { t } = useUiLang();
  const url = state.token ? `${origin}/c/${state.token}` : "";
  const days = [1, 3, 7, 14, 30].includes(defaultDays) ? defaultDays : 14;
  const whatsapp = url
    ? `https://wa.me/?text=${encodeURIComponent(`Welcome! Please check in online before you arrive (about 3 minutes).\nBienvenue ! Merci de vous enregistrer en ligne avant votre arrivée (environ 3 minutes).\n${url}`)}`
    : "";

  return (
    <div className="flex flex-col gap-3.5">
      <form ref={formRef} action={action} className="grid items-end gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
        <label className="field">
          <span className="label">{t("Guest or booking name (only you see it)")}</span>
          <input className="input fill" name="label" placeholder={t("e.g. Emma Walsh")} required maxLength={80} />
        </label>
        <label className="field">
          <span className="label">{t("Link stays open for")}</span>
          <select className="input fill" name="days" defaultValue={days}>
            <option value={1}>{t("1 day")}</option>
            {[3, 7, 14, 30].map((n) => <option key={n} value={n}>{t("{n} days", { n })}</option>)}
          </select>
        </label>
        <button className="btn btn-p btn-lg" disabled={pending}>{pending ? t("Creating…") : t("Create link")}</button>
      </form>
      {state.error && <div className="note n-bad" role="alert">{state.error}</div>}
      {url && (
        <div className="flex flex-col gap-2" role="status">
          <div className="flex items-center gap-2 rounded-full bg-[var(--paper)] py-1.5 pe-1.5 ps-5">
            <span className="mono min-w-0 flex-1 truncate text-[13px]" data-testid="new-link">{url}</span>
            <CopyButton text={url} label={t("Copy link")} />
          </div>
          <div className="flex flex-wrap gap-2">
            <a className="btn btn-sm btn-soft" href={whatsapp} target="_blank" rel="noreferrer">{t("Open in WhatsApp")}</a>
            <span className="self-center text-xs muted">{t("The guest fills in the form on their phone. You'll see it under Today.")}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function ReplaceQrButton() {
  const [asking, setAsking] = useState(false);
  const { t } = useUiLang();
  if (!asking) {
    return (
      <button type="button" className="btn btn-sm btn-bad self-start" onClick={() => setAsking(true)}>
        {t("Replace QR code")}
      </button>
    );
  }
  return (
    <form action={regenerateQrAction} className="note n-bad flex-col">
      <span>{t("The printed code stops working right away. Print the new poster after this.")}</span>
      <div className="flex gap-2">
        <button type="button" className="btn btn-sm" onClick={() => setAsking(false)}>{t("Keep current code")}</button>
        <button className="btn btn-sm btn-bad">{t("Replace it")}</button>
      </div>
    </form>
  );
}
