import { describe, expect, it } from "vitest";
import { looksLikePhone, whatsappNumber } from "./phone";

describe("whatsappNumber", () => {
  it("turns Moroccan local numbers into international ones", () => {
    expect(whatsappNumber("0612345678")).toBe("212612345678");
    expect(whatsappNumber("06 12 34 56 78")).toBe("212612345678");
    expect(whatsappNumber("612345678")).toBe("212612345678");
  });
  it("keeps international numbers", () => {
    expect(whatsappNumber("+212 6 12 34 56 78")).toBe("212612345678");
    expect(whatsappNumber("00212612345678")).toBe("212612345678");
    expect(whatsappNumber("+33 6 12 34 56 78")).toBe("33612345678");
  });
  it("drops numbers too short to be real", () => {
    expect(whatsappNumber("123")).toBe("");
    expect(whatsappNumber("")).toBe("");
  });
});

describe("looksLikePhone", () => {
  it("accepts usual formats and empty values", () => {
    expect(looksLikePhone("")).toBe(true);
    expect(looksLikePhone("+212 524 00 00 00")).toBe(true);
    expect(looksLikePhone("(0524) 38-12-12")).toBe(true);
  });
  it("refuses text", () => {
    expect(looksLikePhone("abc")).toBe(false);
    expect(looksLikePhone("call me")).toBe(false);
    expect(looksLikePhone("12")).toBe(false);
  });
});
