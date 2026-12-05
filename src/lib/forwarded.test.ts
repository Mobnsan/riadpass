import { describe, expect, it } from "vitest";
import { trustedForwardedHost } from "./forwarded";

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
