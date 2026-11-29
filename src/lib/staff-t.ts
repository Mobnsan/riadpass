import "server-only";
import { currentUser } from "./auth";
import { DEFAULT_UI_LANG, translator, uiDir, uiLocale } from "./ui-lang";

export async function getT() {
  const user = await currentUser();
  const lang = user?.uiLang ?? DEFAULT_UI_LANG;
  return { lang, t: translator(lang), locale: uiLocale(lang), dir: uiDir(lang) };
}
