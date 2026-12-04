import { describe, expect, it } from "vitest";
import { DICTIONARIES } from "./i18n";
import { flattenGuestDict, inflateGuestDict, isWorldLanguage, languageDir } from "./machine-dict";
import { registerUiStrings, staffSourceStrings, translate, uiDir } from "./ui-lang";
import { WORLD_LANGUAGES } from "./world-languages";

describe("world languages", () => {
  it("lists hundreds of languages including Moroccan ones", () => {
    expect(WORLD_LANGUAGES.length).toBeGreaterThan(500);
    for (const code of ["ary", "zgh", "shi", "tzm", "ja", "sw"]) expect(isWorldLanguage(code)).toBe(true);
    expect(isWorldLanguage("xx-YY")).toBe(false);
    expect(isWorldLanguage("zzz")).toBe(false);
  });

  it("knows right-to-left scripts", () => {
    expect(languageDir("fa")).toBe("rtl");
    expect(languageDir("ary")).toBe("rtl");
    expect(languageDir("ja")).toBe("ltr");
  });
});

describe("guest dictionary for machine translation", () => {
  const flat = flattenGuestDict();

  it("turns functions into numbered placeholders", () => {
    expect(flat["common.step"]).toBe("Step {0} of {1}");
    expect(flat["stay.nights"]).toBe("{0} nights");
    expect(flat["stay.nights#one"]).toBe("1 night");
    expect(flat.dir).toBeUndefined();
  });

  it("rebuilds a working dictionary from translated strings", () => {
    const strings = Object.fromEntries(Object.entries(flat).map(([k, v]) => [k, `«${v}»`]));
    const dict = inflateGuestDict("ja", strings);
    expect(dict.common.continue).toBe("«Continue»");
    expect(dict.common.step(2, 5)).toBe("«Step 2 of 5»");
    expect(dict.stay.nights(1)).toBe("«1 night»");
    expect(dict.stay.nights(3)).toBe("«3 nights»");
    expect(dict.confirm.guestsValue(2, 0)).toBe("2");
    expect(dict.dir).toBe("ltr");
    expect(dict.languageName).toBe("日本語");
    expect(inflateGuestDict("fa", strings).dir).toBe("rtl");
  });

  it("falls back to English for missing strings", () => {
    const dict = inflateGuestDict("sw", {});
    expect(dict.common.continue).toBe(DICTIONARIES.en.common.continue);
    expect(dict.common.step(1, 2)).toBe("Step 1 of 2");
  });
});

describe("staff screens in a machine language", () => {
  it("uses registered strings and the singular form", () => {
    const source = staffSourceStrings();
    expect(source["Your account"]).toBe("Your account");
    expect(source["{n} nights#one"]).toBe("{n} night");
    registerUiStrings("sw", { "Your account": "Akaunti yako", "{n} nights": "usiku {n}", "{n} nights#one": "usiku mmoja" });
    expect(translate("sw", "Your account")).toBe("Akaunti yako");
    expect(translate("sw", "{n} nights", { n: 1 })).toBe("usiku mmoja");
    expect(translate("sw", "{n} nights", { n: 4 })).toBe("usiku 4");
    expect(translate("sw", "Log out")).toBe("Log out");
    expect(uiDir("ur")).toBe("rtl");
  });
});
