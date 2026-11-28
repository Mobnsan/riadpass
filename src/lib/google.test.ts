import { createHash } from "node:crypto";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { codeChallenge, openFlow, sealFlow, startGoogleFlow, verifyGoogleIdToken } from "./google";

const CLIENT_ID = "client-123.apps.googleusercontent.com";
const NONCE = "nonce-abc";
let privateKey: CryptoKey;
let keys: ReturnType<typeof createLocalJWKSet>;

beforeAll(async () => {
  const pair = await generateKeyPair("RS256");
  privateKey = pair.privateKey;
  keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(pair.publicKey)), kid: "k1", alg: "RS256" }] });
});

function idToken(claims: Record<string, unknown>, overrides: { issuer?: string; audience?: string; expires?: string } = {}) {
  return new SignJWT({ email: "Karim@Example.com", email_verified: true, name: "Karim Benali", nonce: NONCE, ...claims })
    .setProtectedHeader({ alg: "RS256", kid: "k1" })
    .setSubject("google-sub-1")
    .setIssuer(overrides.issuer ?? "https://accounts.google.com")
    .setAudience(overrides.audience ?? CLIENT_ID)
    .setIssuedAt()
    .setExpirationTime(overrides.expires ?? "5m")
    .sign(privateKey);
}

describe("Google ID token", () => {
  it("accepts a valid token and lowercases the email", async () => {
    const identity = await verifyGoogleIdToken(await idToken({}), { clientId: CLIENT_ID, nonce: NONCE, keys });
    expect(identity).toEqual({ sub: "google-sub-1", email: "karim@example.com", name: "Karim Benali" });
  });

  it("accepts the short issuer Google also uses", async () => {
    await expect(verifyGoogleIdToken(await idToken({}, { issuer: "accounts.google.com" }), { clientId: CLIENT_ID, nonce: NONCE, keys })).resolves.toBeTruthy();
  });

  it("rejects a token for another app", async () => {
    await expect(verifyGoogleIdToken(await idToken({}, { audience: "other-app" }), { clientId: CLIENT_ID, nonce: NONCE, keys })).rejects.toThrow();
  });

  it("rejects a token from another issuer", async () => {
    await expect(verifyGoogleIdToken(await idToken({}, { issuer: "https://evil.example" }), { clientId: CLIENT_ID, nonce: NONCE, keys })).rejects.toThrow();
  });

  it("rejects an expired token", async () => {
    await expect(verifyGoogleIdToken(await idToken({}, { expires: "-1m" }), { clientId: CLIENT_ID, nonce: NONCE, keys })).rejects.toThrow();
  });

  it("rejects a replayed token with another nonce", async () => {
    await expect(verifyGoogleIdToken(await idToken({ nonce: "other" }), { clientId: CLIENT_ID, nonce: NONCE, keys })).rejects.toThrow(/nonce/);
  });

  it("rejects an unverified email", async () => {
    await expect(verifyGoogleIdToken(await idToken({ email_verified: false }), { clientId: CLIENT_ID, nonce: NONCE, keys })).rejects.toThrow(/verified/);
  });

  it("rejects a token signed by someone else", async () => {
    const other = await generateKeyPair("RS256");
    const forged = await new SignJWT({ email: "a@b.c", email_verified: true, nonce: NONCE })
      .setProtectedHeader({ alg: "RS256", kid: "k1" }).setSubject("x").setIssuer("https://accounts.google.com").setAudience(CLIENT_ID).setExpirationTime("5m")
      .sign(other.privateKey);
    await expect(verifyGoogleIdToken(forged, { clientId: CLIENT_ID, nonce: NONCE, keys })).rejects.toThrow();
  });
});

describe("Google sign-in flow", () => {
  const key = new TextEncoder().encode("a-test-session-secret-of-32-characters!!");

  it("builds the Google URL with PKCE, state and nonce", async () => {
    const { url, flow } = await startGoogleFlow(CLIENT_ID, "https://app.example/auth/google/callback", "login");
    const params = new URL(url).searchParams;
    expect(new URL(url).origin).toBe("https://accounts.google.com");
    expect(params.get("client_id")).toBe(CLIENT_ID);
    expect(params.get("redirect_uri")).toBe("https://app.example/auth/google/callback");
    expect(params.get("scope")).toBe("openid email profile");
    expect(params.get("state")).toBe(flow.state);
    expect(params.get("nonce")).toBe(flow.nonce);
    expect(params.get("code_challenge_method")).toBe("S256");
    expect(params.get("code_challenge")).toBe(await codeChallenge(flow.verifier));
    expect(flow.state).not.toBe(flow.nonce);
  });

  it("computes the PKCE challenge as base64url SHA-256 of the verifier", async () => {
    const verifier = "dBjftJeZ4CVP-mJ92K9oDV5i-DSDvvJn-Gx5RZ8bA3T8Ze0";
    expect(await codeChallenge(verifier)).toBe(createHash("sha256").update(verifier).digest("base64url"));
  });

  it("seals the flow in a signed cookie and rejects tampering", async () => {
    const { flow } = await startGoogleFlow(CLIENT_ID, "https://app.example/cb", "link");
    const sealed = await sealFlow(flow, key);
    expect(await openFlow(sealed, key)).toEqual(flow);
    expect(await openFlow(`${sealed.slice(0, -2)}xx`, key)).toBeNull();
    expect(await openFlow(sealed, new TextEncoder().encode("another-secret-of-at-least-32-chars!!!!"))).toBeNull();
    expect(await openFlow(undefined, key)).toBeNull();
  });
});
