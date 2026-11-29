export const PROPERTY_TIME_ZONE = "Africa/Casablanca";

export function isoDateInZone(date: Date, timeZone = PROPERTY_TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function todayIso(): string {
  return isoDateInZone(new Date());
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function nightsBetween(arrival: string, departure: string): number {
  return Math.round((Date.parse(`${departure}T00:00:00Z`) - Date.parse(`${arrival}T00:00:00Z`)) / 86_400_000);
}

export function formatDate(iso: string, locale = "en-GB", opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }): string {
  return new Intl.DateTimeFormat(locale, { ...opts, timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
}

export function formatDay(value: Date | string, locale = "en-GB", opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }): string {
  return new Intl.DateTimeFormat(locale, { ...opts, timeZone: PROPERTY_TIME_ZONE }).format(typeof value === "string" ? new Date(value) : value);
}

export function formatDateTime(value: Date | string, locale = "en-GB"): string {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: PROPERTY_TIME_ZONE,
  }).format(typeof value === "string" ? new Date(value) : value);
}

export function toIsoDate(value: Date | string): string {
  if (typeof value === "string") return value.slice(0, 10);
  return isoDateInZone(value, "UTC");
}
