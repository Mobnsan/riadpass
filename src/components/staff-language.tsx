"use client";

import { useState, useTransition } from "react";
import { setLanguageAction } from "@/app/app/account/actions";
import { WorldLanguageDialog } from "@/components/language-picker";
import { useUiLang } from "@/components/ui-lang-provider";
import { UI_LANGUAGE_NAMES, UI_LANGUAGES } from "@/lib/ui-lang";
import { languageInfo } from "@/lib/world-languages";

export function StaffLanguageChooser({ back, compact }: { back?: "welcome"; compact?: boolean }) {
  const { lang, t } = useUiLang();
  const [busy, setBusy] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const choose = (code: string) => {
    setBusy(code);
    const form = new FormData();
    form.set("lang", code);
    if (back) form.set("back", back);
    startTransition(async () => {
      await setLanguageAction(form);
      setBusy(null);
    });
  };
  const extra = !(UI_LANGUAGES as readonly string[]).includes(lang);
  const idle = compact ? "btn-ghost" : "";
  const active = compact ? "btn-soft" : "btn-p";
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("Language")}>
        {UI_LANGUAGES.map((code) => (
          <button key={code} type="button" className={`btn btn-sm ${code === lang ? active : idle}`} aria-pressed={code === lang} lang={code} disabled={!!busy} onClick={() => choose(code)}>
            {UI_LANGUAGE_NAMES[code]}
          </button>
        ))}
        {extra && (
          <button type="button" className={`btn btn-sm ${active}`} aria-pressed="true" lang={lang} disabled>
            {languageInfo(lang).native}
          </button>
        )}
        <WorldLanguageDialog
          labels={{ more: t("More languages"), title: t("Choose a language"), search: t("Search a language"), none: t("No language matches"), close: t("Close") }}
          current={lang}
          onPick={choose}
          busy={busy}
          buttonClassName={`btn btn-sm ${compact ? "btn-ghost" : ""}`}
        />
      </div>
      {busy && !(UI_LANGUAGES as readonly string[]).includes(busy) && (
        <p className="text-[12.5px] muted" role="status">{t("Translating the screens into {language}… the first time takes a few seconds.", { language: languageInfo(busy).native })}</p>
      )}
    </div>
  );
}
