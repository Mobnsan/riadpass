import { describe, expect, it } from "vitest";
import { isWeakPassword } from "./auth-rules";

describe("isWeakPassword", () => {
  it("refuses common and repeated passwords", () => {
    for (const p of ["password123", "Password1!", "azerty1234", "1234567890", "aaaaaaaaaa", "ababababab", "marrakech2026", "motdepasse1"]) expect(isWeakPassword(p), p).toBe(true);
  });
  it("refuses a password that is just the name or email", () => {
    expect(isWeakPassword("youssef2026", ["Youssef", "youssef@riad.ma"])).toBe(true);
  });
  it("accepts ordinary strong passwords", () => {
    for (const p of ["Riad-test-2026!", "fngk-e2v2-fywg", "tajine au citron", "Youssef-Riad-77-blue"]) expect(isWeakPassword(p), p).toBe(false);
  });
});
