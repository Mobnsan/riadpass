import { describe, expect, it } from "vitest";
import { newLinkToken, newReferenceCode } from "./tokens";

describe("newReferenceCode", () => {
  it("uses the property initials without the word riad", () => {
    expect(newReferenceCode("Riad Dar Zitoun")).toMatch(/^DZ-\d{4}$/);
    expect(newReferenceCode("Dar Lalla Fès")).toMatch(/^DL-\d{4}$/);
    expect(newReferenceCode("Riad")).toMatch(/^RR-\d{4}$/);
  });
});

describe("newLinkToken", () => {
  it("is long, URL-safe and unique", () => {
    const a = newLinkToken();
    const b = newLinkToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{24}$/);
    expect(a).not.toBe(b);
  });
});
