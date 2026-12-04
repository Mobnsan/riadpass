import { type Dict, DICTIONARIES } from "./i18n";
import { languageDir, languageInfo, languageLocale } from "./world-languages";

export { isWorldLanguage, languageDir, languageInfo, languageLocale } from "./world-languages";

export type FlatStrings = Record<string, string>;

const FIXED = new Set(["dir", "locale", "languageName"]);
function sentinels(count: number): string[] {
  return Array.from({ length: count }, (_, i) => `{${i}}`);
}

export function flattenGuestDict(dict: Dict = DICTIONARIES.en): FlatStrings {
  const out: FlatStrings = {};
  const walk = (node: Record<string, unknown>, prefix: string) => {
    for (const [key, value] of Object.entries(node)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (!prefix && FIXED.has(key)) continue;
      if (typeof value === "string") out[path] = value;
      else if (typeof value === "function") {
        const fn = value as (...args: unknown[]) => string;
        const args = sentinels(Math.max(fn.length, 1));
        const many = fn(...args);
        out[path] = many;
        const one = fn(1, ...args.slice(1));
        if (one !== many.replace("{0}", "1")) out[`${path}#one`] = one;
      } else if (value && typeof value === "object") walk(value as Record<string, unknown>, path);
    }
  };
  walk(dict as unknown as Record<string, unknown>, "");
  return out;
}

function fill(template: string, args: unknown[]): string {
  return template.replace(/\{(\d+)\}/g, (match, i: string) => (Number(i) < args.length ? String(args[Number(i)]) : match));
}

export function inflateGuestDict(code: string, strings: FlatStrings): Dict {
  const base = DICTIONARIES.en;
  const build = (node: Record<string, unknown>, prefix: string): Record<string, unknown> => {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(node)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (!prefix && FIXED.has(key)) {
        result[key] = value;
        continue;
      }
      if (typeof value === "string") result[key] = strings[path] ?? value;
      else if (typeof value === "function") {
        const many = strings[path];
        const one = strings[`${path}#one`];
        if (path === "confirm.guestsValue") {
          result[key] = (adults: number, children: number) => (children ? fill(many ?? "{0} + {1}", [adults, children]) : String(adults));
        } else if (many === undefined) result[key] = value;
        else result[key] = (...args: unknown[]) => fill(args[0] === 1 && one ? one : many, args);
      } else if (value && typeof value === "object") result[key] = build(value as Record<string, unknown>, path);
    }
    return result;
  };
  const dict = build(base as unknown as Record<string, unknown>, "") as unknown as Dict;
  return { ...dict, dir: languageDir(code), locale: languageLocale(code), languageName: languageInfo(code).native } as Dict;
}
