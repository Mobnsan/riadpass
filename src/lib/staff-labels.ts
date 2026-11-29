import { formatDate } from "./dates";
import type { GuestStatus } from "./domain";
import type { GuestRow } from "./staff";

export const STATUS_LABEL: Record<GuestStatus, string> = {
  to_review: "To review",
  confirmed: "Confirmed",
  rejected: "Rejected",
  declared: "Declared",
};

export const DOC_LABEL: Record<string, string> = {
  passport: "Passport",
  cnie: "CNIE",
  residence_permit: "Residence permit",
  other: "Other",
};

export const SOURCE_LABEL: Record<string, string> = { link: "Personal link", qr: "Reception QR", reception: "At reception" };

export function groupLabel(g: Pick<GuestRow, "groupAdults" | "groupChildren" | "isPrimary">, t: (key: string, vars?: Record<string, string | number>) => string = (k) => k): string {
  if (!g.isPrimary) return t("Companion");
  const parts = [];
  if (g.groupAdults > 1) parts.push(g.groupAdults > 2 ? t("+{n} adults", { n: g.groupAdults - 1 }) : t("+1 adult"));
  if (g.groupChildren > 0) parts.push(g.groupChildren > 1 ? t("{n} children", { n: g.groupChildren }) : t("1 child"));
  return parts.join(", ");
}

export function stayLabel(g: Pick<GuestRow, "arrivalDate" | "departureDate">, locale = "en-GB"): string {
  return `${formatDate(g.arrivalDate, locale)} → ${formatDate(g.departureDate, locale)}`;
}

