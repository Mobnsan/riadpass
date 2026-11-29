"use client";

import { useId } from "react";

type FieldProps = { name: string; label: string; error?: string; hint?: string; className?: string } & React.InputHTMLAttributes<HTMLInputElement>;

export function Field({ name, label, error, hint, className = "", id, ...rest }: FieldProps) {
  const auto = useId();
  const inputId = id ?? `f-${auto}`;
  const noteId = `${inputId}-note`;
  return (
    <div className={`field ${className}`}>
      <label className="label" htmlFor={inputId}>{label}</label>
      <input
        id={inputId}
        className={`input ${error ? "err" : ""}`}
        name={name}
        aria-invalid={!!error}
        aria-describedby={error || hint ? noteId : undefined}
        {...rest}
      />
      {error ? <span id={noteId} className="err-msg">{error}</span> : hint ? <span id={noteId} className="hint">{hint}</span> : null}
    </div>
  );
}
