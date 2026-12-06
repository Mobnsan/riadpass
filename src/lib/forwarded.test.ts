import { describe, expect, it } from "vitest";
import { CANONICAL_ORIGIN, googleRedirectOrigin, relayState, relayTarget, trustedForwardedHost } from "./forwarded";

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
