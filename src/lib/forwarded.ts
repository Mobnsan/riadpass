export const FORWARDED_HOSTS = ["riadpass.fromza.com"] as const;

export function trustedForwardedHost(value: string | null | undefined): string | null {
  const host = (value ?? "").split(",")[0].trim().toLowerCase();
  return (FORWARDED_HOSTS as readonly string[]).includes(host) ? host : null;
}

export const CANONICAL_ORIGIN = "https://riadpass.riadpass.workers.dev";
const RELAY_SEPARATOR = "~";

export function googleRedirectOrigin(origin: string): string {
  return trustedForwardedHost(new URL(origin).host) ? CANONICAL_ORIGIN : origin;
}

export function relayState(origin: string, state: string): string {
  const host = trustedForwardedHost(new URL(origin).host);
  return host ? `${host}${RELAY_SEPARATOR}${state}` : state;
}

export function relayTarget(state: string | null): string | null {
  if (!state) return null;
  const at = state.indexOf(RELAY_SEPARATOR);
  return at > 0 ? trustedForwardedHost(state.slice(0, at)) : null;
}
