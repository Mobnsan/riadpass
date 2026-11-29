"use client";

import { createContext, useContext } from "react";
import { DEFAULT_UI_LANG, type Translate, translator, type UiLang, uiLocale } from "@/lib/ui-lang";

const UiLangContext = createContext<UiLang>(DEFAULT_UI_LANG);

export function UiLangProvider({ lang, children }: { lang: UiLang; children: React.ReactNode }) {
  return <UiLangContext.Provider value={lang}>{children}</UiLangContext.Provider>;
}

export function useUiLang(): { lang: UiLang; t: Translate; locale: string } {
  const lang = useContext(UiLangContext);
  return { lang, t: translator(lang), locale: uiLocale(lang) };
}
