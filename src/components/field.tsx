"use client";

import { useId, useState } from "react";
import { Icon, type IconName } from "@/components/icons";

type FieldProps = { name: string; label: string; error?: string; hint?: string; className?: string; icon?: IconName; reveal?: boolean } & React.InputHTMLAttributes<HTMLInputElement>;

export function Field({ name, label, error, hint, className = "", id, icon, reveal = false, type, ...rest }: FieldProps) {
  const auto = useId();
  const [shown, setShown] = useState(false);
  const inputId = id ?? `f-${auto}`;
  const noteId = `${inputId}-note`;
  const input = (
    <input
      id={inputId}
      className={`input ${error ? "err" : ""} ${reveal ? "has-reveal" : ""}`}
      name={name}
      type={reveal && shown ? "text" : type}
      aria-invalid={!!error}
      aria-describedby={error || hint ? noteId : undefined}
      {...rest}
    />
  );
  return (
    <div className={`field ${className}`}>
      <label className="label" htmlFor={inputId}>{label}</label>
      {icon || reveal ? (
        <div className="input-wrap">
          {icon && <Icon name={icon} className="ico-s" />}
          {input}
          {reveal && (
            <button type="button" className="reveal" onClick={() => setShown((v) => !v)} aria-label={shown ? "Hide password" : "Show password"} aria-pressed={shown}>
              <Icon name={shown ? "eyeOff" : "eye"} className="ico-s" />
            </button>
          )}
        </div>
      ) : (
        input
      )}
      {error ? <span id={noteId} className="err-msg">{error}</span> : hint ? <span id={noteId} className="hint">{hint}</span> : null}
    </div>
  );
}

export function EmailSuggestion({ suggestion, warned, label }: { suggestion?: string; warned?: string; label?: string }) {
  return (
    <>
      {warned && <input type="hidden" name="email_warned" value={warned} />}
      {suggestion && (
        <button
          type="button"
          className="btn btn-sm self-start -mt-2"
          data-testid="email-suggestion"
          onClick={(e) => {
            const input = e.currentTarget.form?.elements.namedItem("email");
            if (input instanceof HTMLInputElement) {
              input.value = suggestion;
              const note = input.closest(".field")?.querySelector(".err-msg");
              const hidden = note instanceof HTMLElement ? note : null;
              const invalid = input.getAttribute("aria-invalid");
              input.classList.remove("err");
              input.removeAttribute("aria-invalid");
              if (hidden) hidden.style.display = "none";
              input.form?.addEventListener(
                "submit",
                () => {
                  input.classList.add("err");
                  if (invalid !== null) input.setAttribute("aria-invalid", invalid);
                  if (hidden) hidden.style.display = "";
                },
                { once: true },
              );
              input.focus();
            }
            e.currentTarget.hidden = true;
          }}
        >
          {label ?? `Use ${suggestion}`}
        </button>
      )}
    </>
  );
}
