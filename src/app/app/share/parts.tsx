"use client";

import { useActionState, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { type ActionState, createLinkAction, regenerateQrAction } from "../actions";

export function CopyButton({ text, label = "Copy", small = false }: { text: string; label?: string; small?: boolean }) {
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
    <button type="button" className={`btn ${small ? "btn-sm" : ""}`} onClick={copy} aria-live="polite">
      <Icon name={copied ? "check" : "copy"} className="ico-s" />
      {copied ? "Copied" : label}
    </button>
  );
}

export function NewLinkForm({ origin, defaultDays }: { origin: string; defaultDays: number }) {
  const [state, action, pending] = useActionState<ActionState & { token?: string }, FormData>(createLinkAction, {});
  const formRef = useRef<HTMLFormElement>(null);
  const url = state.token ? `${origin}/c/${state.token}` : "";
  const days = [1, 3, 7, 14, 30].includes(defaultDays) ? defaultDays : 14;
  const whatsapp = url
    ? `https://wa.me/?text=${encodeURIComponent(`Welcome! Please check in online before you arrive (about 3 minutes): ${url}`)}`
    : "";

  return (
    <div className="flex flex-col gap-3.5">
      <form ref={formRef} action={action} className="grid items-end gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
        <label className="field">
          <span className="label">Guest or booking name (only you see it)</span>
          <input className="input fill" name="label" placeholder="e.g. Emma Walsh" required maxLength={80} />
        </label>
        <label className="field">
          <span className="label">Link stays open for</span>
          <select className="input fill" name="days" defaultValue={days}>
            <option value={1}>1 day</option>
            <option value={3}>3 days</option>
            <option value={7}>7 days</option>
            <option value={14}>14 days</option>
            <option value={30}>30 days</option>
          </select>
        </label>
        <button className="btn btn-p btn-lg" disabled={pending}>{pending ? "Creating…" : "Create link"}</button>
      </form>
      {state.error && <div className="note n-bad" role="alert">{state.error}</div>}
      {url && (
        <div className="flex flex-col gap-2" role="status">
          <div className="flex items-center gap-2 rounded-full bg-[var(--paper)] py-1.5 pe-1.5 ps-5">
            <span className="mono min-w-0 flex-1 truncate text-[13px]" data-testid="new-link">{url}</span>
            <CopyButton text={url} label="Copy link" />
          </div>
          <div className="flex flex-wrap gap-2">
            <a className="btn btn-sm btn-soft" href={whatsapp} target="_blank" rel="noreferrer">Open in WhatsApp</a>
            <span className="self-center text-xs muted">The guest fills in the form on their phone. You&apos;ll see it under Today.</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function ReplaceQrButton() {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="btn btn-sm btn-bad self-start" onClick={() => setAsking(true)}>
        Replace QR code
      </button>
    );
  }
  return (
    <form action={regenerateQrAction} className="note n-bad flex-col">
      <span>The printed code stops working right away. Print the new poster after this.</span>
      <div className="flex gap-2">
        <button type="button" className="btn btn-sm" onClick={() => setAsking(false)}>Keep current code</button>
        <button className="btn btn-sm btn-bad">Replace it</button>
      </div>
    </form>
  );
}
