import { afterEach, describe, expect, it, vi } from "vitest";
import { checkEmail, emailProblem, isDisposableDomain, suggestDomain } from "./email-check";

function dns(records: Record<string, { Status: number; Answer?: { type: number; data: string }[] } | "error">) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const name = new URL(url).searchParams.get("name") ?? "";
      const record = records[name] ?? { Status: 3 };
      if (record === "error") throw new Error("network down");
      return new Response(JSON.stringify(record), { headers: { "content-type": "application/dns-json" } });
    }),
  );
}

const mx = (host: string) => ({ Status: 0, Answer: [{ type: 15, data: `10 ${host}.` }] });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("suggestDomain", () => {
  it("catches one-letter typos and swapped letters in common providers", () => {
    expect(suggestDomain("gmial.com")).toBe("gmail.com");
    expect(suggestDomain("gmail.con")).toBe("gmail.com");
    expect(suggestDomain("hotmial.fr")).toBe("hotmail.fr");
    expect(suggestDomain("outlok.com")).toBe("outlook.com");
  });

  it("leaves real and unrelated domains alone", () => {
    expect(suggestDomain("gmail.com")).toBeNull();
    expect(suggestDomain("hotmail.fr")).toBeNull();
    expect(suggestDomain("riad-dar-zitoun.ma")).toBeNull();
  });
});

describe("isDisposableDomain", () => {
  it("knows throwaway inboxes and their subdomains", () => {
    expect(isDisposableDomain("yopmail.com")).toBe(true);
    expect(isDisposableDomain("x.mailinator.com")).toBe(true);
    expect(isDisposableDomain("gmail.com")).toBe(false);
  });
});

describe("checkEmail", () => {
  it("accepts an address whose domain receives mail", async () => {
    dns({ "riad.ma": mx("mail.riad.ma") });
    expect(await checkEmail("amina@riad.ma")).toEqual({ ok: true });
  });

  it("rejects a domain that does not exist", async () => {
    dns({});
    const verdict = await checkEmail("amina@nowhere-at-all-xyz.com");
    expect(verdict).toEqual({ ok: false, reason: "no_mail" });
    expect(emailProblem(verdict)).toMatch(/can't receive mail/);
  });

  it("rejects a domain that declares it takes no mail", async () => {
    dns({ "example.com": { Status: 0, Answer: [{ type: 15, data: "0 ." }] } });
    expect(await checkEmail("a@example.com")).toEqual({ ok: false, reason: "no_mail" });
  });

  it("suggests the right provider for a typo, and lets the user keep it", async () => {
    dns({ "gmial.com": mx("mx.gmial.com") });
    expect(await checkEmail("amina@gmial.com")).toEqual({ ok: false, reason: "typo", suggestion: "amina@gmail.com" });
    expect(await checkEmail("amina@gmial.com", { allowTypo: true })).toEqual({ ok: true });
  });

  it("refuses temporary inboxes even when they receive mail", async () => {
    dns({ "yopmail.com": mx("mx.yopmail.com") });
    expect(await checkEmail("x@yopmail.com")).toEqual({ ok: false, reason: "disposable" });
  });

  it("does not block sign-up when DNS cannot be reached", async () => {
    dns({ "riad.ma": "error" });
    expect(await checkEmail("amina@riad.ma")).toEqual({ ok: true });
  });

  it("only skips the check for test domains when they are configured", async () => {
    dns({});
    expect((await checkEmail("a@e2e.riadpass.test")).ok).toBe(false);
    vi.stubEnv("TEST_EMAIL_DOMAINS", "e2e.riadpass.test");
    expect((await checkEmail("a@e2e.riadpass.test")).ok).toBe(true);
  });
});
