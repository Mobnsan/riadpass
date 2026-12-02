import { describe, expect, it } from "vitest";
import { translate } from "./ui-lang";

describe("plural forms", () => {
  it("uses the singular for one in English", () => {
    expect(translate("en", "{n} links waiting", { n: 1 })).toBe("1 link waiting");
    expect(translate("en", "{n} links waiting", { n: 3 })).toBe("3 links waiting");
  });

  it("uses the singular for zero and one in French", () => {
    expect(translate("fr", "{n} confirmed", { n: 0 })).toBe("0 confirmée");
    expect(translate("fr", "{n} confirmed", { n: 1 })).toBe("1 confirmée");
    expect(translate("fr", "{n} confirmed", { n: 2 })).toBe("2 confirmées");
  });

  it("uses Arabic one, two and plural forms", () => {
    expect(translate("ar", "{n} nights", { n: 1 })).toBe("ليلة واحدة");
    expect(translate("ar", "{n} nights", { n: 2 })).toBe("ليلتان");
    expect(translate("ar", "{n} nights", { n: 5 })).toBe("5 ليالٍ");
    expect(translate("ar", "{n} nights", { n: 14 })).toBe("14 ليلة");
  });

  it("leaves messages without a count alone", () => {
    expect(translate("fr", "Your account")).toBe("Votre compte");
  });
});
