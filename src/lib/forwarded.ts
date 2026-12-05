export const FORWARDED_HOSTS = ["riadpass.fromza.com"] as const;

export function trustedForwardedHost(value: string | null | undefined): string | null {
  const host = (value ?? "").split(",")[0].trim().toLowerCase();
  return (FORWARDED_HOSTS as readonly string[]).includes(host) ? host : null;
}
