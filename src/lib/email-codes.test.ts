import { describe, expect, it, vi } from "vitest";
import { codeEmail } from "./email-templates";
import { hashCode, maskEmail, newCode, normalizeCode } from "./email-codes";
import { mailProvider, sender } from "./mailer";

vi.mock("./db", () => ({ query: vi.fn() }));

describe("email codes", () => {
  it("makes six random digits", () => {
    const codes = new Set(Array.from({ length: 200 }, () => newCode()));
    for (const c of codes) expect(c).toMatch(/^\d{6}$/);
    expect(codes.size).toBeGreaterThan(190);
  });

  it("accepts spaces, dashes and Arabic digits but nothing else", () => {
    expect(normalizeCode(" 123 456 ")).toBe("123456");
    expect(normalizeCode("123-456")).toBe("123456");
    expect(normalizeCode("١٢٣٤٥٦")).toBe("123456");
    expect(normalizeCode("12345")).toBeNull();
    expect(normalizeCode("12345a")).toBeNull();
    expect(normalizeCode(null)).toBeNull();
  });

  it("hashes a code for one user and one purpose only", async () => {
    vi.stubEnv("SESSION_SECRET", "test-secret-value-long-enough-0123456789");
    const a = await hashCode("verify", "u1", "123456");
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).toBe(await hashCode("verify", "u1", "123456"));
    expect(a).not.toBe(await hashCode("reset", "u1", "123456"));
    expect(a).not.toBe(await hashCode("verify", "u2", "123456"));
    vi.unstubAllEnvs();
  });

  it("hides most of the email", () => {
    expect(maskEmail("amina@riad.ma")).toBe("am•••@riad.ma");
    expect(maskEmail("a@b.co")).toBe("a•@b.co");
  });
});

describe("code emails", () => {
  it("writes the code in the person's language", () => {
    const fr = codeEmail({ purpose: "verify", code: "042917", name: "Amina El Fassi", lang: "fr", minutes: 10 });
    expect(fr.subject).toBe("042917 est votre code RiadPass");
    expect(fr.text).toContain("Bonjour Amina,");
    expect(fr.html).toContain(">042917<");
    const ar = codeEmail({ purpose: "reset", code: "111222", name: "سلمى", lang: "ar", minutes: 10 });
    expect(ar.html).toContain('dir="rtl"');
    expect(ar.text).toContain("10 دقائق");
    expect(codeEmail({ purpose: "reset", code: "1", name: "x", lang: "de", minutes: 10 }).subject).toContain("réinitialiser");
  });

  it("escapes names in the HTML", () => {
    const mail = codeEmail({ purpose: "verify", code: "000001", name: "<b>Bad</b>", lang: "en", minutes: 10 });
    expect(mail.html).not.toContain("<b>Bad");
  });
});

describe("mailer", () => {
  it("reads the sender name and address", () => {
    expect(sender("RiadPass <no-reply@riadpass.fromza.com>")).toEqual({ name: "RiadPass", address: "no-reply@riadpass.fromza.com" });
    expect(sender("hello@x.ma")).toEqual({ name: "RiadPass", address: "hello@x.ma" });
  });

  it("picks the provider from the keys that are set", () => {
    vi.stubEnv("MAIL_OUTBOX", "");
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("BREVO_API_KEY", "");
    vi.stubEnv("CF_EMAIL_API_TOKEN", "");
    expect(mailProvider()).toBeNull();
    vi.stubEnv("CF_EMAIL_API_TOKEN", "t");
    vi.stubEnv("CF_EMAIL_ACCOUNT_ID", "a");
    expect(mailProvider()).toBe("cloudflare");
    vi.stubEnv("RESEND_API_KEY", "k");
    expect(mailProvider()).toBe("resend");
    vi.unstubAllEnvs();
  });
});
