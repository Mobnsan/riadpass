import { describe, expect, it } from "vitest";
import { CANONICAL_ORIGIN, googleRedirectOrigin, relayState, relayTarget, ipFromHeaders, trustedForwardedHost } from "./forwarded";

describe("trustedForwardedHost", () => {
  it("accepts only the RiadPass custom domain", () => {
    expect(trustedForwardedHost("riadpass.fromza.com")).toBe("riadpass.fromza.com");
    expect(trustedForwardedHost("RiadPass.Fromza.com, proxy.example")).toBe("riadpass.fromza.com");
  });

  it("ignores any other forwarded host", () => {
    expect(trustedForwardedHost("evil.example")).toBeNull();
    expect(trustedForwardedHost("fromza.com")).toBeNull();
    expect(trustedForwardedHost(null)).toBeNull();
  });
});

describe("Google sign-in relay", () => {
  it("sends the custom domain through the registered address", () => {
    expect(googleRedirectOrigin("https://riadpass.fromza.com")).toBe(CANONICAL_ORIGIN);
    expect(googleRedirectOrigin("http://localhost:3000")).toBe("http://localhost:3000");
    expect(googleRedirectOrigin(CANONICAL_ORIGIN)).toBe(CANONICAL_ORIGIN);
  });

  it("marks the state so the callback knows where to send the person back", () => {
    const state = relayState("https://riadpass.fromza.com", "abc");
    expect(state).toBe("riadpass.fromza.com~abc");
    expect(relayTarget(state)).toBe("riadpass.fromza.com");
    expect(relayState("http://localhost:3000", "abc")).toBe("abc");
    expect(relayTarget("abc")).toBeNull();
    expect(relayTarget("evil.example~abc")).toBeNull();
    expect(relayTarget(null)).toBeNull();
  });
});

describe("ipFromHeaders", () => {
  const h = (values: Record<string, string>) => new Headers(values);
  it("uses the connecting address for direct visitors", () => {
    expect(ipFromHeaders(h({ "cf-connecting-ip": "41.250.1.2", "x-real-ip": "1.1.1.1" }))).toBe("41.250.1.2");
  });
  it("uses the visitor address passed on by the trusted forwarder", () => {
    expect(ipFromHeaders(h({ "cf-connecting-ip": "2a06:98c0:3600::103", "cf-worker": "fromza.com", "x-riadpass-visitor-ip": "41.250.1.2" }))).toBe("41.250.1.2");
    expect(ipFromHeaders(h({ "cf-connecting-ip": "2a06:98c0:3600::103", "cf-worker": "fromza.com", "x-riadpass-visitor-ip": "2A02:4780:1::5" }))).toBe("2a02:4780:1::5");
  });
  it("ignores forwarded addresses from any other worker", () => {
    expect(ipFromHeaders(h({ "cf-connecting-ip": "2a06:98c0:3600::103", "cf-worker": "evil.example", "x-riadpass-visitor-ip": "41.250.1.2" }))).toBe("2a06:98c0:3600::103");
  });
  it("ignores the header when the request did not come through a worker", () => {
    expect(ipFromHeaders(h({ "cf-connecting-ip": "41.250.1.2", "x-riadpass-visitor-ip": "9.9.9.9" }))).toBe("41.250.1.2");
  });
  it("ignores values that are not addresses", () => {
    expect(ipFromHeaders(h({ "cf-connecting-ip": "2a06:98c0:3600::103", "cf-worker": "fromza.com", "x-riadpass-visitor-ip": "hello" }))).toBe("2a06:98c0:3600::103");
  });
});
