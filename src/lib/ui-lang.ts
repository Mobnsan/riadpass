import { DICTIONARY } from "./ui-dict";

export const UI_LANGUAGES = ["fr", "en", "ar"] as const;
export type UiLang = (typeof UI_LANGUAGES)[number];
export const UI_LANGUAGE_NAMES: Record<UiLang, string> = { fr: "Français", en: "English", ar: "العربية" };
export const DEFAULT_UI_LANG: UiLang = "fr";

export type Vars = Record<string, string | number>;
export type Translate = (key: string, vars?: Vars) => string;

export function isUiLang(value: unknown): value is UiLang {
  return typeof value === "string" && (UI_LANGUAGES as readonly string[]).includes(value);
}

export function uiLocale(lang: UiLang): string {
  return lang === "fr" ? "fr-FR" : lang === "ar" ? "ar-MA" : "en-GB";
}

export function uiDir(lang: UiLang): "rtl" | "ltr" {
  return lang === "ar" ? "rtl" : "ltr";
}

export function translate(lang: UiLang, key: string, vars?: Vars): string {
  const text = lang === "en" ? key : (DICTIONARY[lang][key] ?? key);
  return vars ? text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match)) : text;
}

export function translator(lang: UiLang): Translate {
  return (key, vars) => translate(lang, key, vars);
}
