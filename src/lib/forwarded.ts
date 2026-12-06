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

export const TRUSTED_WORKER_ZONES = ["fromza.com"] as const;
export const VISITOR_IP_HEADER = "x-riadpass-visitor-ip";

function looksLikeIp(value: string): boolean {
  return /^[0-9.]{7,15}$/.test(value) || (/^[0-9a-f:]{2,39}$/i.test(value) && value.includes(":"));
}

export function ipFromHeaders(h: { get(name: string): string | null }): string {
  const direct = h.get("cf-connecting-ip")?.trim() || h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || "unknown";
  const zone = h.get("cf-worker")?.trim().toLowerCase();
  if (!zone || !(TRUSTED_WORKER_ZONES as readonly string[]).includes(zone)) return direct;
  const forwarded = h.get(VISITOR_IP_HEADER)?.trim() || "";
  return looksLikeIp(forwarded) ? forwarded.toLowerCase() : direct;
}
