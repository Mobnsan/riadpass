import Link from "next/link";
import { countryName } from "@/lib/countries";
import { formatDate } from "@/lib/dates";
import type { GuestStatus } from "@/lib/domain";
import type { GuestRow } from "@/lib/staff";
import { avatarTone, initials } from "./icons";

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

export function StatusPill({ status }: { status: GuestStatus }) {
  return <span className={`pill s-${status}`}>{STATUS_LABEL[status]}</span>;
}

export function GuestAvatar({ guest, size = 40 }: { guest: Pick<GuestRow, "firstNames" | "lastName">; size?: number }) {
  return (
    <span className={`av ${avatarTone(guest.lastName)}`} style={{ width: size, height: size }}>
      {initials(guest.firstNames, guest.lastName)}
    </span>
  );
}

export function groupLabel(g: Pick<GuestRow, "groupAdults" | "groupChildren" | "isPrimary">): string {
  if (!g.isPrimary) return "Companion";
  const parts = [];
  if (g.groupAdults > 1) parts.push(`+${g.groupAdults - 1} adult${g.groupAdults > 2 ? "s" : ""}`);
  if (g.groupChildren > 0) parts.push(`${g.groupChildren} child${g.groupChildren > 1 ? "ren" : ""}`);
  return parts.join(", ");
}

export function stayLabel(g: Pick<GuestRow, "arrivalDate" | "departureDate">): string {
  return `${formatDate(g.arrivalDate)} → ${formatDate(g.departureDate)}`;
}

export function GuestCard({ guest, action }: { guest: GuestRow; action?: React.ReactNode }) {
  const extra = groupLabel(guest);
  return (
    <div className="card-tight flex items-center gap-3">
      <GuestAvatar guest={guest} />
      <Link href={`/app/forms/${guest.id}`} className="min-w-0 flex-1 text-inherit no-underline" style={{ color: "inherit" }}>
        <div className="truncate font-medium">
          {guest.firstNames} {guest.lastName}
          {extra && <span className="text-xs muted"> · {extra}</span>}
        </div>
        <div className="truncate text-xs muted">
          {countryName(guest.nationality, "en")} · {DOC_LABEL[guest.documentType]} <span className="mono">{guest.documentNumber}</span>
        </div>
        <div className="text-xs muted">{stayLabel(guest)}{guest.room ? ` · Room ${guest.room}` : ""}</div>
      </Link>
      {action ?? <StatusPill status={guest.status} />}
    </div>
  );
}

export function EmptyState({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-2 py-10 text-center">
      <span className="text-[15px] font-semibold">{title}</span>
      <span className="max-w-[380px] text-[13px] muted">{body}</span>
      {children}
    </div>
  );
}
