"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { WORLD_LANGUAGES } from "@/lib/world-languages";

export type LanguagePickerLabels = { more: string; title: string; search: string; none: string; close: string };

function normalize(text: string): string {
  return text.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function WorldLanguageDialog({
  labels,
  current,
  onPick,
  buttonClassName = "btn btn-sm btn-ghost",
  busy,
}: {
  labels: LanguagePickerLabels;
  current?: string;
  onPick: (code: string) => void;
  buttonClassName?: string;
  busy?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      input.current?.focus();
    }
    if (!open && el.open) el.close();
  }, [open]);

  const list = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return WORLD_LANGUAGES;
    return WORLD_LANGUAGES.filter((l) => normalize(l.name).includes(q) || normalize(l.native).includes(q) || l.code === q);
  }, [query]);

  return (
    <>
      <button type="button" className={buttonClassName} onClick={() => setOpen(true)} data-testid="more-languages" aria-haspopup="dialog">
        <Icon name="globe" className="ico-s" />
        {labels.more}
      </button>
      <dialog ref={dialog} className="lang-dialog" aria-label={labels.title} onClose={() => setOpen(false)} onClick={(e) => e.target === dialog.current && setOpen(false)}>
        <div className="lang-dialog-inner">
          <div className="flex items-center gap-2">
            <h2 className="h2 flex-1">{labels.title}</h2>
            <button type="button" className="round" onClick={() => setOpen(false)} aria-label={labels.close}><Icon name="close" /></button>
          </div>
          <label className="lang-search">
            <Icon name="search" className="ico-s" />
            <input ref={input} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={labels.search} aria-label={labels.search} autoComplete="off" />
          </label>
          <ul className="lang-list" role="listbox" aria-label={labels.title}>
            {list.map((l) => (
              <li key={l.code}>
                <button
                  type="button"
                  role="option"
                  aria-selected={l.code === current}
                  className={`lang-item ${l.code === current ? "is-current" : ""}`}
                  disabled={!!busy}
                  onClick={() => onPick(l.code)}
                  data-lang={l.code}
                >
                  <span lang={l.code} className="font-medium">{l.native}</span>
                  {l.native !== l.name && <span className="text-[12.5px] muted">{l.name}</span>}
                  {busy === l.code ? <span className="spinner ms-auto" aria-hidden="true" /> : l.code === current ? <Icon name="check" className="ico-s ms-auto" /> : null}
                </button>
              </li>
            ))}
            {list.length === 0 && <li className="p-4 text-[13px] muted">{labels.none}</li>}
          </ul>
        </div>
      </dialog>
    </>
  );
}
