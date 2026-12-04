import { isWorldLanguage, languageDir, languageLocale } from "./world-languages";
import { DICTIONARY } from "./ui-dict";
import { PLURALS } from "./ui-plurals";

export const UI_LANGUAGES = ["fr", "en", "ar"] as const;
type BuiltinLang = (typeof UI_LANGUAGES)[number];
export type UiLang = string;
export const UI_LANGUAGE_NAMES: Record<BuiltinLang, string> = { fr: "Français", en: "English", ar: "العربية" };
export const DEFAULT_UI_LANG: UiLang = "fr";

const MACHINE = new Map<string, Record<string, string>>();

export function isBuiltinUiLang(value: unknown): value is BuiltinLang {
  return typeof value === "string" && (UI_LANGUAGES as readonly string[]).includes(value);
}

export function registerUiStrings(lang: string, strings: Record<string, string> | null | undefined): void {
  if (strings && !isBuiltinUiLang(lang)) MACHINE.set(lang, strings);
}

export function machineUiStrings(lang: string): Record<string, string> | null {
  return isBuiltinUiLang(lang) ? null : (MACHINE.get(lang) ?? null);
}

export function staffSourceStrings(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of [...Object.keys(DICTIONARY.fr), ...Object.keys(DICTIONARY.ar)]) out[key] = key;
  for (const [key, text] of Object.entries(PLURALS.en)) {
    out[key.slice(0, key.lastIndexOf("#"))] ??= key.slice(0, key.lastIndexOf("#"));
    if (key.endsWith("#one")) out[key] = text;
  }
  return out;
}

export type Vars = Record<string, string | number>;
export type Translate = (key: string, vars?: Vars) => string;

export function isUiLang(value: unknown): value is UiLang {
  return isBuiltinUiLang(value) || isWorldLanguage(value);
}

export function uiLocale(lang: UiLang): string {
  return lang === "fr" ? "fr-FR" : lang === "ar" ? "ar-MA" : lang === "en" ? "en-GB" : languageLocale(lang);
}

export function uiDir(lang: UiLang): "rtl" | "ltr" {
  return languageDir(lang);
}

const pluralRules = new Map<UiLang, Intl.PluralRules>();

function pluralForm(lang: UiLang, key: string, n: number): string | undefined {
  let rules = pluralRules.get(lang);
  if (!rules) {
    try {
      rules = new Intl.PluralRules(uiLocale(lang));
    } catch {
      rules = new Intl.PluralRules("en");
    }
    pluralRules.set(lang, rules);
  }
  const form = rules.select(n);
  if (isBuiltinUiLang(lang)) return PLURALS[lang][`${key}#${form}`];
  return form === "one" ? MACHINE.get(lang)?.[`${key}#one`] : undefined;
}

export function translate(lang: UiLang, key: string, vars?: Vars): string {
  const plural = typeof vars?.n === "number" ? pluralForm(lang, key, vars.n) : undefined;
  const text = plural ?? (lang === "en" ? key : isBuiltinUiLang(lang) ? (DICTIONARY[lang as "fr" | "ar"][key] ?? key) : (MACHINE.get(lang)?.[key] ?? key));
  return vars ? text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match)) : text;
}

export function translator(lang: UiLang): Translate {
  return (key, vars) => translate(lang, key, vars);
}
