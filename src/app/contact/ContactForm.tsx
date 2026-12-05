"use client";

import { Field } from "@/components/field";
import { Icon } from "@/components/icons";
import { useFormAction } from "@/components/use-form-action";
import { contactAction, type ContactState } from "./actions";

export function ContactForm({ topics, topic, name, email }: { topics: [string, string][]; topic: string; name: string; email: string }) {
  const [state, onSubmit, pending] = useFormAction(contactAction, {} as ContactState);
  const err = (f: string) => state.fields?.[f];
  if (state.sent) {
    return (
      <div className="note n-info" role="status" data-testid="contact-sent">
        <Icon name="check" />
        <span>Thank you, we got your message{state.sent !== "ok" ? <> (reference <b className="mono">{state.sent}</b>)</> : null}. We&apos;ll answer by email.</span>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="card flex flex-col gap-4" noValidate data-testid="contact-form">
      <div className="field">
        <label className="label" htmlFor="contact-topic">Topic</label>
        <select id="contact-topic" name="topic" className={`input ${err("topic") ? "err" : ""}`} defaultValue={topic}>
          {topics.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <Field name="name" label="Your name" autoComplete="name" defaultValue={name} error={err("name")} />
      <Field name="email" label="Your email" type="email" autoComplete="email" defaultValue={email} error={err("email")} hint="We only use it to answer you." />
      <div className="field">
        <label className="label" htmlFor="contact-message">Message</label>
        <textarea id="contact-message" name="message" rows={6} className={`input ${err("message") ? "err" : ""}`} aria-invalid={!!err("message")} aria-describedby={err("message") ? "contact-message-note" : undefined} maxLength={4000} />
        {err("message") && <span id="contact-message-note" className="err-msg">{err("message")}</span>}
      </div>
      <div aria-hidden="true" className="hidden">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      {state.error && <div className="note n-bad" role="alert">{state.error}</div>}
      <button className="btn btn-p btn-lg" disabled={pending}>{pending ? <><span className="btn-spin" aria-hidden="true" />Sending…</> : "Send message"}</button>
    </form>
  );
}
